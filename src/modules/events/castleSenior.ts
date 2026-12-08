import { observable, runInAction } from 'mobx';
import { EventBus } from '../../core/eventBus';
import { Merchant } from '../npc_shop';
import { Session } from '../session';
import { addNotification } from '../chat';
import { t, type TextKey } from '../../i18n';
import {
  CastleSiegeDefenseBuyRequestPacket,
  CastleSiegeDefenseRepairRequestPacket,
  CastleSiegeDefenseUpgradeRequestPacket,
  CastleSiegeGateListRequestPacket,
  CastleSiegeHuntingZoneEnterRequestPacket,
  CastleSiegeHuntingZoneEntranceSettingPacket,
  CastleSiegeStatueListRequestPacket,
  CastleSiegeTaxChangeRequestPacket,
  CastleSiegeTaxInfoRequestPacket,
  CastleSiegeTaxMoneyWithdrawPacket,
  CloseNpcRequestPacket,
} from '@versions/shared/packets/ClientToServerPackets';
import type { EventLayer } from './layer';

/**
 * MekkaMU: the castle owner's windows. The Senior (NPC 223, `NpcWindowResponse` CastleSeniorNPC)
 * manages the castle for its owner guild: the gates and statues (buy, repair, upgrade), the Chaos
 * Machine and store taxes, the Land of Trials entrance (open to everyone, or only the owner guild
 * and its alliance) and fee, and the tribute. The Land of Trials guard (NPC 220) answers a talk with
 * `C1 B9 03` and lets the hero in for the fee (`C1 B9 05`). Written from OpenMU's packet
 * documentation (docs/Packets in the server repository); the answers are read at their documented
 * offsets.
 */

// ---- 1. tuning -------------------------------------------------------------

/** `CastleSiegeTaxProvider`: the Chaos Machine and store taxes are 0..3 %, the fee 0..300,000 zen. */
export const MAXIMUM_PERCENT_TAX = 3;
export const MAXIMUM_HUNT_FEE = 300_000;

/** The castle gate and the guardian statue (`CastleSiegeNpcDefinition`). */
export const CASTLE_GATE = 277;
export const GUARDIAN_STATUE = 283;

/** `CastleSiegeUpgradeType`. */
export const UPGRADE = { defense: 1, regen: 2, life: 3 } as const;
export type UpgradeKind = keyof typeof UPGRADE;

/** `CastleSiegeTaxType`. */
export const TAX = { chaos: 1, store: 2, hunt: 3 } as const;
export type TaxKind = keyof typeof TAX;

/** The highest upgrade level of every kind. */
export const MAXIMUM_UPGRADE_LEVEL = 3;

/**
 * The upgrades of OpenMU's Season 6 castle configuration (`CastleSiegeUpgradeDefinition`), by level 1
 * to 3: Jewels of Guardian and zen, and for life the maximum HP each level gives. The NPC list carries
 * the defense and regeneration levels but not the life level, so that one is read off the maximum HP
 * here, as the original client does.
 */
type Upgrade = { jewels: number; zen: number };
const UPGRADES: Readonly<Record<number, Partial<Record<UpgradeKind, readonly Upgrade[]>>>> = {
  [CASTLE_GATE]: {
    defense: [{ jewels: 2, zen: 3_000_000 }, { jewels: 3, zen: 3_000_000 }, { jewels: 4, zen: 3_000_000 }],
    life: [{ jewels: 2, zen: 1_000_000 }, { jewels: 3, zen: 1_000_000 }, { jewels: 4, zen: 1_000_000 }],
  },
  [GUARDIAN_STATUE]: {
    defense: [{ jewels: 3, zen: 3_000_000 }, { jewels: 5, zen: 3_000_000 }, { jewels: 7, zen: 3_000_000 }],
    regen: [{ jewels: 3, zen: 5_000_000 }, { jewels: 5, zen: 5_000_000 }, { jewels: 7, zen: 5_000_000 }],
    life: [{ jewels: 3, zen: 1_000_000 }, { jewels: 5, zen: 1_000_000 }, { jewels: 7, zen: 1_000_000 }],
  },
};
const LIFE_HP: Readonly<Record<number, readonly number[]>> = {
  [CASTLE_GATE]: [1_900_000, 2_500_000, 3_500_000, 5_200_000],
  [GUARDIAN_STATUE]: [1_500_000, 2_200_000, 3_400_000, 5_000_000],
};

const MESSAGE_MS = 5000;

// ---- 2. state + readers ----------------------------------------------------

export type DefenseNpc = {
  number: number;
  index: number;
  defenseLevel: number;
  regenLevel: number;
  maxHp: number;
  hp: number;
  x: number;
  y: number;
  alive: boolean;
};

/** `huntFee` and `huntPublic` come only with the extended answer (client >= 106.3). */
export type SeniorTaxes = { chaos: number; store: number; treasury: number; huntFee?: number; huntPublic?: boolean };

/** `CastleSiegeHuntZoneAccessType`. */
export const HUNT_ACCESS = ['failed', 'guest', 'alliance', 'master'] as const;
export type HuntAccess = (typeof HUNT_ACCESS)[number];

export type HuntGuard = { access: HuntAccess; open: boolean; fee: number; maxFee: number; step: number };

const state = observable(
  {
    seniorOpen: false,
    taxes: null as SeniorTaxes | null,
    /** The Land of Trials entrance, from the extended tax answer or as last set here. */
    huntPublic: null as boolean | null,
    gates: [] as readonly DefenseNpc[],
    statues: [] as readonly DefenseNpc[],
    guard: null as HuntGuard | null,
  },
  {},
  { deep: false }
);

export function castleSenior(): {
  open: boolean;
  taxes: SeniorTaxes | null;
  huntPublic: boolean | null;
  gates: readonly DefenseNpc[];
  statues: readonly DefenseNpc[];
} {
  return { open: state.seniorOpen, taxes: state.taxes, huntPublic: state.huntPublic, gates: state.gates, statues: state.statues };
}

/** The Land of Trials guard's answer while its window is up. */
export function landOfTrialsGuard(): HuntGuard | null {
  return state.guard;
}

// ---- 3. commands -----------------------------------------------------------

function send(packet: { buffer: DataView }): void {
  if (!Session.isOffline) Session.sendToGS(packet.buffer);
}

function closeTalk(): void {
  send(CloseNpcRequestPacket.createPacket());
}

/** Asks the Senior again for the taxes, the treasury, the gates and the statues. */
export function refreshCastleSenior(): void {
  send(CastleSiegeTaxInfoRequestPacket.createPacket());
  send(CastleSiegeGateListRequestPacket.createPacket());
  send(CastleSiegeStatueListRequestPacket.createPacket());
}

/** `NpcWindowResponse` CastleSeniorNPC. */
export function openCastleSenior(): void {
  Merchant.dropNpcTalk();
  runInAction(() => {
    state.seniorOpen = true;
    state.taxes = null;
    state.gates = [];
    state.statues = [];
  });
  refreshCastleSenior();
}

/** Closes the Senior's window; `notify` false keeps the talk open (the Lord's Mix tray takes it over). */
export function closeCastleSenior(notify = true): void {
  if (!state.seniorOpen) return;
  runInAction(() => (state.seniorOpen = false));
  if (notify) closeTalk();
}

export function setTax(kind: TaxKind, value: number): void {
  const max = kind === 'hunt' ? MAXIMUM_HUNT_FEE : MAXIMUM_PERCENT_TAX;
  const packet = CastleSiegeTaxChangeRequestPacket.createPacket();
  packet.buffer.setUint8(4, TAX[kind]);
  packet.buffer.setUint32(5, Math.max(0, Math.min(max, Math.floor(value))), false);
  send(packet);
}

export function withdrawTribute(amount: number): void {
  if (!(amount > 0)) return;
  const packet = CastleSiegeTaxMoneyWithdrawPacket.createPacket();
  packet.buffer.setUint32(4, Math.floor(amount), false);
  send(packet);
}

/** Opens the Land of Trials to everyone (fee paid), or only to the owner guild and its alliance. */
export function setLandOfTrialsPublic(isPublic: boolean): void {
  const packet = CastleSiegeHuntingZoneEntranceSettingPacket.createPacket();
  packet.buffer.setUint8(4, isPublic ? 1 : 0);
  send(packet);
}

function npcPacket<P extends { buffer: DataView }>(packet: P, npc: DefenseNpc): P {
  packet.buffer.setUint32(4, npc.number, true);
  packet.buffer.setUint32(8, npc.index, true);
  return packet;
}

export function buyDefense(npc: DefenseNpc): void {
  send(npcPacket(CastleSiegeDefenseBuyRequestPacket.createPacket(), npc));
}

export function repairDefense(npc: DefenseNpc): void {
  send(npcPacket(CastleSiegeDefenseRepairRequestPacket.createPacket(), npc));
}

/** The upgrade kinds an NPC takes: the gate defense and life, the statue all three. */
export function upgradeKinds(npc: DefenseNpc): UpgradeKind[] {
  return (Object.keys(UPGRADES[npc.number] ?? {}) as UpgradeKind[]);
}

/** The life level: the highest level whose maximum HP the NPC has reached. */
export function lifeLevel(npc: DefenseNpc): number {
  const table = LIFE_HP[npc.number] ?? [];
  let level = 0;
  table.forEach((hp, i) => {
    if (npc.maxHp >= hp) level = i;
  });
  return level;
}

export function upgradeLevel(npc: DefenseNpc, kind: UpgradeKind): number {
  if (kind === 'defense') return npc.defenseLevel;
  if (kind === 'regen') return npc.regenLevel;
  return lifeLevel(npc);
}

/** The cost of the next level of an upgrade, or null at the top. */
export function nextUpgrade(npc: DefenseNpc, kind: UpgradeKind): (Upgrade & { level: number }) | null {
  const level = upgradeLevel(npc, kind) + 1;
  const cost = UPGRADES[npc.number]?.[kind]?.[level - 1];
  return level <= MAXIMUM_UPGRADE_LEVEL && cost ? { ...cost, level } : null;
}

export function upgradeDefense(npc: DefenseNpc, kind: UpgradeKind, level: number): void {
  const packet = npcPacket(CastleSiegeDefenseUpgradeRequestPacket.createPacket(), npc);
  packet.buffer.setUint32(12, UPGRADE[kind], true);
  packet.buffer.setUint32(16, level, true);
  send(packet);
}

export function enterLandOfTrials(): void {
  const guard = state.guard;
  if (!guard) return;
  const packet = CastleSiegeHuntingZoneEnterRequestPacket.createPacket();
  packet.buffer.setUint32(4, guard.access === 'alliance' ? 0 : guard.fee, true);
  send(packet);
}

export function closeLandOfTrialsGuard(notify = true): void {
  if (!state.guard) return;
  runInAction(() => (state.guard = null));
  if (notify) closeTalk();
}

// ---- 4. packets ------------------------------------------------------------

function readLongBE(view: DataView, offset: number): number {
  if (view.byteLength < offset + 8) return 0;
  return Number(view.getBigUint64(offset, false));
}

/** `C1 B2 08 CastleSiegeTaxInfoResponse`, and its 20-byte `...ExtendedResponse` with the Land of Trials fee and entrance. */
export function parseTaxInfo(view: DataView): SeniorTaxes | null {
  if (view.byteLength < 7 || view.getUint8(4) !== 1) return null;
  const taxes: SeniorTaxes = { chaos: view.getUint8(5), store: view.getUint8(6), treasury: readLongBE(view, 7) };
  if (view.byteLength >= 20) {
    taxes.huntFee = view.getUint32(15, false);
    taxes.huntPublic = view.getUint8(19) !== 0;
  }
  return taxes;
}

/** `C2 B3 CastleSiegeNpcList`: entries of 28 bytes from offset 12. */
export function parseDefenseList(view: DataView): DefenseNpc[] {
  if (view.byteLength < 12 || view.getUint8(4) !== 1) return [];
  const count = view.getUint32(8, true);
  const list: DefenseNpc[] = [];
  for (let i = 0; i < count; i++) {
    const at = 12 + i * 28;
    if (at + 27 > view.byteLength) break;
    list.push({
      number: view.getUint32(at, true),
      index: view.getUint32(at + 4, true),
      defenseLevel: view.getUint32(at + 8, true),
      regenLevel: view.getUint32(at + 12, true),
      maxHp: view.getUint32(at + 16, true),
      hp: view.getUint32(at + 20, true),
      x: view.getUint8(at + 24),
      y: view.getUint8(at + 25),
      alive: view.getUint8(at + 26) !== 0,
    });
  }
  return list.sort((a, b) => a.index - b.index);
}

/** `C1 B9 03 CastleSiegeHuntingZoneGuardInfo`. */
export function parseHuntGuard(view: DataView): HuntGuard {
  return {
    access: HUNT_ACCESS[view.getUint8(4)] ?? 'failed',
    open: view.getUint8(5) !== 0,
    fee: view.byteLength >= 12 ? view.getUint32(8, true) : 0,
    maxFee: view.byteLength >= 16 ? view.getUint32(12, true) : MAXIMUM_HUNT_FEE,
    step: view.byteLength >= 20 ? view.getUint32(16, true) : 10_000,
  };
}

function notify(key: string, success: boolean): void {
  addNotification(t(key as TextKey), success ? 'info' : 'error', MESSAGE_MS);
}

/** `CastleSiegeNpcOperationResult`: 0 failed .. 7 not found. */
function operationKey(result: number): string {
  return `castleSenior.op.${result <= 7 ? result : 0}`;
}

/** Registers the Senior's and the Land of Trials guard's listeners; the events module installs it. */
export function installCastleSenior(): void {
  // The 20-byte extended answer dispatches under its own name (createSocket matches the length).
  for (const name of ['CastleSiegeTaxInfoResponse', 'CastleSiegeTaxInfoExtendedResponse'] as const) {
    EventBus.on(name, packet => {
      if (!state.seniorOpen) return;
      const taxes = parseTaxInfo(packet);
      runInAction(() => {
        state.taxes = taxes;
        if (taxes?.huntPublic !== undefined) state.huntPublic = taxes.huntPublic;
      });
    });
  }

  EventBus.on('CastleSiegeNpcList', packet => {
    if (!state.seniorOpen) return;
    const list = parseDefenseList(packet);
    const gates = list.filter(npc => npc.number === CASTLE_GATE);
    const statues = list.filter(npc => npc.number === GUARDIAN_STATUE);
    runInAction(() => {
      if (gates.length) state.gates = gates;
      if (statues.length) state.statues = statues;
    });
  });

  EventBus.on('CastleSiegeTaxChangeResponse', packet => {
    const ok = packet.getUint8(4) === 1;
    notify(ok ? 'castleSenior.taxSaved' : 'castleSenior.notAllowed', ok);
    if (ok && state.seniorOpen) send(CastleSiegeTaxInfoRequestPacket.createPacket());
  });

  EventBus.on('CastleSiegeTributeWithdrawResponse', packet => {
    const ok = packet.getUint8(4) === 1;
    notify(ok ? 'castleSenior.withdrawn' : 'castleSenior.withdrawFailed', ok);
    if (ok && state.seniorOpen) send(CastleSiegeTaxInfoRequestPacket.createPacket());
  });

  EventBus.on('CastleSiegeHuntingZoneEntranceSettingResponse', packet => {
    const ok = packet.getUint8(4) === 1;
    const isPublic = packet.byteLength > 5 && packet.getUint8(5) !== 0;
    if (ok) runInAction(() => (state.huntPublic = isPublic));
    notify(ok ? (isPublic ? 'castleSenior.huntOpened' : 'castleSenior.huntClosed') : 'castleSenior.notAllowed', ok);
  });

  for (const name of ['CastleSiegeDefenseBuyResponse', 'CastleSiegeDefenseRepairResponse', 'CastleSiegeDefenseUpgradeResponse'] as const) {
    EventBus.on(name, packet => {
      const result = packet.getUint8(4);
      notify(operationKey(result), result === 1);
      if (state.seniorOpen) refreshCastleSenior();
    });
  }

  EventBus.on('CastleSiegeHuntingZoneGuardInfo', packet => {
    Merchant.dropNpcTalk();
    const guard = parseHuntGuard(packet);
    runInAction(() => (state.guard = guard));
  });

  // 1 entered; anything else is refused (closed, no castle owner, not enough zen).
  EventBus.on('CastleSiegeHuntingZoneEnterResponse', packet => {
    if (packet.getUint8(4) === 1) {
      closeLandOfTrialsGuard(false);
      return;
    }
    notify('castleSenior.enterRefused', false);
  });
}

// ---- 5. the layer ----------------------------------------------------------

export const castleSeniorLayer: EventLayer = {
  name: 'castleSenior',
  reset: () => {
    closeCastleSenior(false);
    closeLandOfTrialsGuard(false);
  },
  state: () => ({ open: state.seniorOpen || state.guard !== null, running: false }),
};
