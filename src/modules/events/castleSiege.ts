import { observable, runInAction } from 'mobx';
import { EventBus } from '../../core/eventBus';
import { readWireString } from '../../core/binaryUtils';
import { ItemGroup } from '@/controllers/item_rules';
import { Merchant } from '../npc_shop';
import { Hero } from '../hero';
import { Session } from '../session';
import { Social } from '../social/social';
import { addNotification } from '../chat';
import { t, type TextKey } from '../../i18n';
import {
  CastleSiegeMarkRegistrationPacket,
  CastleSiegeRegisteredGuildsListRequestPacket,
  CastleSiegeRegistrationRequestPacket,
  CastleSiegeRegistrationStateRequestPacket,
  CastleSiegeStatusRequestPacket,
  CastleSiegeUnregisterRequestPacket,
  CloseNpcRequestPacket,
} from '@versions/shared/packets/ClientToServerPackets';
import type { EventLayer } from './layer';

/**
 * MekkaMU: the Castle Siege guardsman's window (NPC 224 at the bridge of Valley of Loren). The server
 * answers the talk with `NpcWindowResponse` CastleSiegeGuardsman; the window then asks for the castle's
 * state (`C1 B2 00`), the hero's guild registration (`C1 B2 03`) and the registered guilds (`C1 B4`),
 * and sends the guild registration (`C1 B2 01`), the Sign of Lord (`C1 B2 04`) and the give-up
 * (`C1 B2 02`). Written from OpenMU's packet documentation (docs/Packets in the server repository).
 *
 * The generated readers of these answers stop at their first string, and the guild list reads its
 * count one byte early, so the fields are read here from the documented offsets.
 */

// ---- 1. tuning -------------------------------------------------------------

/** The Sign of Lord: the Rena's item at level 3. */
const SIGN_OF_LORD = { group: ItemGroup.Potion, num: 21, level: 3 } as const;

const MESSAGE_MS = 5000;

/** `CastleSiegeState` of the server, in its order. */
export const SIEGE_STATES = [
  'idle1', 'registerGuild', 'idle2', 'registerMark', 'idle3', 'notify', 'ready', 'start', 'end', 'endCycle',
] as const;
export type SiegeState = (typeof SIEGE_STATES)[number];

// ---- 2. state + readers ----------------------------------------------------

export type SiegeDate = { year: number; month: number; day: number; hour: number; minute: number };

export type SiegeStatus = {
  state: SiegeState | null;
  stateStart: SiegeDate | null;
  stateEnd: SiegeDate | null;
  siegeStart: SiegeDate | null;
  ownerGuild: string;
  ownerMaster: string;
  /** Seconds left in the current state, when the server sent it. */
  remainingSeconds: number;
};

export type SiegeRegistration = {
  registered: boolean;
  guildName: string;
  marks: number;
  givingUp: boolean;
  rank: number;
};

export type SiegeGuild = { name: string; marks: number; givingUp: boolean; sequence: number };

const state = observable(
  {
    open: false,
    status: null as SiegeStatus | null,
    /** The status answer arrived; `status` stays null when the server has no siege running. */
    answered: false,
    registration: null as SiegeRegistration | null,
    guilds: [] as readonly SiegeGuild[],
  },
  {},
  { deep: false }
);

export function castleSiegeWindow(): {
  open: boolean;
  status: SiegeStatus | null;
  answered: boolean;
  registration: SiegeRegistration | null;
  guilds: readonly SiegeGuild[];
} {
  return { open: state.open, status: state.status, answered: state.answered, registration: state.registration, guilds: state.guilds };
}

/** The bag slot of the first Sign of Lord, or -1. */
export function signOfLordSlot(items: readonly ({ group: number; num: number; lvl?: number } | null)[] = Hero.items): number {
  return items.findIndex(item => item?.group === SIGN_OF_LORD.group && item.num === SIGN_OF_LORD.num
    && (item.lvl ?? 0) === SIGN_OF_LORD.level);
}

// ---- 3. commands -----------------------------------------------------------

function send(packet: { buffer: DataView }): void {
  if (!Session.isOffline) Session.sendToGS(packet.buffer);
}

/** Asks again for the castle, the hero's guild and the registered guilds. */
export function refreshCastleSiege(): void {
  send(CastleSiegeStatusRequestPacket.createPacket());
  if (Social.myGuild) send(CastleSiegeRegistrationStateRequestPacket.createPacket());
  send(CastleSiegeRegisteredGuildsListRequestPacket.createPacket());
}

/** `NpcWindowResponse` CastleSiegeGuardsman. */
export function openCastleSiege(): void {
  Merchant.dropNpcTalk();
  runInAction(() => {
    state.open = true;
    state.status = null;
    state.answered = false;
    state.registration = null;
    state.guilds = [];
  });
  refreshCastleSiege();
}

export function closeCastleSiege(notify = true): void {
  if (!state.open) return;
  runInAction(() => {
    state.open = false;
  });
  // OpenMU keeps the character in NpcDialogOpened until the close arrives.
  if (notify) send(CloseNpcRequestPacket.createPacket());
}

export function registerGuildForSiege(): void {
  send(CastleSiegeRegistrationRequestPacket.createPacket());
}

export function registerSignOfLord(): void {
  const slot = signOfLordSlot();
  if (slot < 0) {
    addNotification(t('castleSiege.noSign'), 'error', MESSAGE_MS);
    return;
  }
  const packet = CastleSiegeMarkRegistrationPacket.createPacket();
  packet.ItemIndex = slot;
  send(packet);
}

export function giveUpSiege(): void {
  const packet = CastleSiegeUnregisterRequestPacket.createPacket();
  packet.IsGivingUp = true;
  send(packet);
}

// ---- 4. packets ------------------------------------------------------------

function readDate(view: DataView, offset: number): SiegeDate | null {
  if (view.byteLength < offset + 6) return null;
  const year = view.getUint16(offset, false);
  if (year === 0) return null;
  return {
    year,
    month: view.getUint8(offset + 2),
    day: view.getUint8(offset + 3),
    hour: view.getUint8(offset + 4),
    minute: view.getUint8(offset + 5),
  };
}

/** `C1 B2 00 CastleSiegeStatusResponse`. */
export function parseSiegeStatus(view: DataView): SiegeStatus | null {
  if (view.byteLength < 6 || view.getUint8(4) !== 1) return null;
  return {
    state: SIEGE_STATES[view.getUint8(5)] ?? null,
    stateStart: readDate(view, 6),
    stateEnd: readDate(view, 12),
    siegeStart: readDate(view, 18),
    ownerGuild: readWireString(view, 24, 32),
    ownerMaster: readWireString(view, 32, 42),
    remainingSeconds: view.byteLength >= 46 ? view.getUint32(42, false) : 0,
  };
}

/** `C1 B2 03 CastleSiegeRegistrationStateResponse`. */
export function parseSiegeRegistration(view: DataView): SiegeRegistration {
  return {
    registered: view.getUint8(4) === 1,
    guildName: readWireString(view, 5, 13),
    marks: view.byteLength >= 17 ? view.getUint32(13, false) : 0,
    givingUp: view.byteLength >= 18 && view.getUint8(17) !== 0,
    rank: view.byteLength >= 19 ? view.getUint8(18) : 0,
  };
}

/** `C2 B4 CastleSiegeRegisteredGuildList`: entries of 14 bytes from offset 12. */
export function parseSiegeGuilds(view: DataView): SiegeGuild[] {
  if (view.byteLength < 12 || view.getUint8(4) !== 1) return [];
  const count = view.getUint32(8, true);
  const guilds: SiegeGuild[] = [];
  for (let i = 0; i < count; i++) {
    const at = 12 + i * 14;
    if (at + 14 > view.byteLength) break;
    guilds.push({
      name: readWireString(view, at, at + 8),
      marks: view.getUint32(at + 8, false),
      givingUp: view.getUint8(at + 12) !== 0,
      sequence: view.getUint8(at + 13),
    });
  }
  return guilds.sort((a, b) => b.marks - a.marks);
}

function notify(key: string, kind: 'info' | 'error'): void {
  addNotification(t(key as TextKey), kind, MESSAGE_MS);
}

/** Registers the Castle Siege listeners; the events module installs it (module.ts). */
export function installCastleSiege(): void {
  EventBus.on('CastleSiegeStatusResponse', packet => {
    if (!state.open) return;
    const status = parseSiegeStatus(packet);
    runInAction(() => {
      state.status = status;
      state.answered = true;
    });
  });

  EventBus.on('CastleSiegeRegistrationStateResponse', packet => {
    if (!state.open) return;
    const registration = parseSiegeRegistration(packet);
    runInAction(() => (state.registration = registration));
  });

  EventBus.on('CastleSiegeRegisteredGuildList', packet => {
    if (!state.open) return;
    const guilds = parseSiegeGuilds(packet);
    runInAction(() => (state.guilds = guilds));
  });

  // `CastleSiegeRegistrationResult`: 1 registered, 2 already, 3 defender, 4 invalid guild,
  // 5 level, 6 no guild, 7 not the registration period, 8 too few members.
  EventBus.on('CastleSiegeRegistrationResponse', packet => {
    const result = packet.getUint8(4);
    notify(`castleSiege.register.${result <= 8 ? result : 0}`, result === 1 ? 'info' : 'error');
    if (state.open) refreshCastleSiege();
  });

  // `CastleSiegeMarkRegistrationResult`: 1 registered, 2 guild not registered, 3 not a Sign of Lord.
  EventBus.on('CastleSiegeMarkRegistrationResponse', packet => {
    const result = packet.getUint8(4);
    notify(`castleSiege.mark.${result <= 3 ? result : 0}`, result === 1 ? 'info' : 'error');
    if (state.open) refreshCastleSiege();
  });

  // `CastleSiegeUnregistrationResult`: 1 done, 2 not registered, 3 not in this state.
  EventBus.on('CastleSiegeUnregisterResponse', packet => {
    const result = packet.getUint8(4);
    notify(`castleSiege.giveUp.${result <= 3 ? result : 0}`, result === 1 ? 'info' : 'error');
    if (state.open) refreshCastleSiege();
  });
}

// ---- 5. the layer ----------------------------------------------------------

export const castleSiegeLayer: EventLayer = {
  name: 'castleSiege',
  // A warp already dropped the dialog server-side.
  reset: () => closeCastleSiege(false),
  state: () => ({ open: state.open, running: false }),
};
