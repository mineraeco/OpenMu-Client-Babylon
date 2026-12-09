import { observable, runInAction } from 'mobx';
import { EventBus } from '../../core/eventBus';
import { ENUM_WORLD } from '../../core/types';
import { Session } from '../session';
import { addNotification, entryRefusalReason } from '../chat';
import { t, type TextKey } from '../../i18n';
import { EnterEmpireGuardianEventPacket } from '@versions/shared/packets/ClientToServerPackets';
import type { EventLayer } from './layer';

/**
 * MekkaMU: the Imperial Guardian (Fortress of the Imperial Guardian). Jerint the Assistant in Devias
 * answers a talk with `NpcWindowResponse` JerintGaionEvententry, which opens his card; its Enter button
 * sends `EnterEmpireGuardianEvent` (C1 F7 01). OpenMU answers with the enter result (C1 F7 02, also sent
 * for each new zone), a timer every second (C1 F7 04) and the result of a zone or of the run (C1 F7 06),
 * hand-written in `versions/season6/packets/imperialGuardian.ts`. The server checks the ticket: a
 * Gaion's Order from Monday to Saturday, a Complete Secromicon on Sunday.
 *
 * Driven by: `NpcWindowResponse` via `openImperialGuardian`, the F7 packets. Read by: Jerint's card and
 * the clock in `versions/shared/ui/windows/events/imperialGuardianWindow.tsx`.
 */

// ---- 1. tuning -------------------------------------------------------------

/** The four fortress maps (`WD_69EMPIREGUARDIAN1 .. WD_72EMPIREGUARDIAN4`). */
const MAPS: ReadonlySet<ENUM_WORLD> = new Set([
  ENUM_WORLD.WD_69EMPIREGUARDIAN1,
  ENUM_WORLD.WD_70EMPIREGUARDIAN2,
  ENUM_WORLD.WD_71EMPIREGUARDIAN3,
  ENUM_WORLD.WD_72EMPIREGUARDIAN4,
]);

/** The request's ticket slot; OpenMU searches the inventory itself. */
const TICKET_SLOT = 1;

/** `ImperialGuardianEnterResult.EnterResult`: 0 entered, 6 level too low (the server sends its own line). */
const ENTERED = 0;
const LEVEL_TOO_LOW = 6;

const RESULT_SECONDS = 10;
const MESSAGE_MS = 5000;

export const IMPERIAL_GUARDIAN_TIMERS = ['loot', 'standby', 'attack'] as const;
export type ImperialGuardianTimer = (typeof IMPERIAL_GUARDIAN_TIMERS)[number];
export const IMPERIAL_GUARDIAN_RESULTS = ['failed', 'cleared', 'success'] as const;
export type ImperialGuardianResult = (typeof IMPERIAL_GUARDIAN_RESULTS)[number];

// ---- 2. state + readers ----------------------------------------------------

const state = observable({ open: false }, {}, { deep: false });

const hud = observable(
  {
    /** 1 (monday) to 7 (sunday), from the enter result. */
    day: 0,
    /** The zone, starting at 1; 0 until the server names one. */
    zone: 0,
    timer: null as ImperialGuardianTimer | null,
    seconds: 0,
    monsters: 0,
    result: null as ImperialGuardianResult | null,
    experience: 0,
    resultSeconds: 0,
  },
  {},
  { deep: false }
);

/** When Enter was pressed: a server line after it is the reason of a refusal. */
let requestedAt = 0;

/** Jerint's card: whether it is up. */
export function imperialGuardianWindow(): { open: boolean } {
  return { open: state.open };
}

export type ImperialGuardianHud = {
  day: number;
  zone: number;
  timer: ImperialGuardianTimer | null;
  seconds: number;
  monsters: number;
  result: ImperialGuardianResult | null;
  experience: number;
};

/** The in-event clock: zone, timer, monsters left, and the result after a zone or the run. */
export function imperialGuardianHud(): ImperialGuardianHud {
  return {
    day: hud.day,
    zone: hud.zone,
    timer: hud.timer,
    seconds: Math.ceil(hud.seconds),
    monsters: hud.monsters,
    result: hud.result,
    experience: hud.experience,
  };
}

export function openImperialGuardian(): void {
  runInAction(() => (state.open = true));
}

export function closeImperialGuardian(): void {
  runInAction(() => (state.open = false));
}

/** The Enter button of Jerint's card. */
export function enterImperialGuardian(): void {
  requestedAt = performance.now();
  const packet = EnterEmpireGuardianEventPacket.createPacket();
  packet.ItemSlot = TICKET_SLOT;
  Session.sendToGS(packet.buffer);
}

function clearHud(): void {
  // The day and zone stay: the enter result can arrive before the map change, and the next one overwrites them.
  runInAction(() => {
    hud.timer = null;
    hud.seconds = 0;
    hud.monsters = 0;
  });
}

function reset(): void {
  closeImperialGuardian();
  // A zone change keeps the map, and the warp out follows the final result: the result outlives the map change.
  clearHud();
}

function update(_map: ENUM_WORLD, dt: number): void {
  if (hud.timer === null && hud.result === null) return;
  runInAction(() => {
    // The server sends the time every second; the clock counts down in between.
    if (hud.seconds > 0) hud.seconds = Math.max(0, hud.seconds - dt);
    if (hud.result !== null) {
      hud.resultSeconds -= dt;
      if (hud.resultSeconds <= 0) hud.result = null;
    }
  });
}

// ---- 3. packets ------------------------------------------------------------

/** Registers the Imperial Guardian listeners; the events module installs it (module.ts). */
export function installImperialGuardian(): void {
  EventBus.on('ImperialGuardianEnterResult', packet => {
    const result = packet.getUint8(4);
    if (result === ENTERED) {
      closeImperialGuardian();
      runInAction(() => {
        hud.day = packet.getUint8(5);
        hud.zone = packet.getUint8(6);
        hud.result = null;
        hud.resultSeconds = 0;
      });
      return;
    }
    if (result === LEVEL_TOO_LOW) return;
    const reason = entryRefusalReason(performance.now(), requestedAt);
    addNotification(reason ?? t(`event.igEnter.${result}` as TextKey), 'error', MESSAGE_MS);
  });

  EventBus.on('ImperialGuardianTimer', packet => {
    const timer = IMPERIAL_GUARDIAN_TIMERS[packet.getUint8(4)] ?? null;
    const seconds = packet.getUint32(8, true) / 1000;
    const monsters = packet.getUint8(12);
    runInAction(() => {
      hud.timer = timer;
      hud.seconds = seconds;
      hud.monsters = monsters;
    });
  });

  EventBus.on('ImperialGuardianResult', packet => {
    const result = IMPERIAL_GUARDIAN_RESULTS[packet.getUint8(4)] ?? 'failed';
    const experience = packet.getUint32(8, true);
    runInAction(() => {
      hud.result = result;
      hud.experience = experience;
      hud.resultSeconds = RESULT_SECONDS;
      hud.timer = null;
      hud.seconds = 0;
    });
    addNotification(t(`event.igResult.${result}` as TextKey, { experience }), result === 'failed' ? 'error' : 'info', MESSAGE_MS);
  });
}

// ---- 4. the layer ----------------------------------------------------------

export const imperialGuardianLayer: EventLayer = {
  name: 'imperialGuardian',
  maps: MAPS,
  reset,
  update,
  state: () => ({ open: state.open, running: hud.timer !== null }),
};
