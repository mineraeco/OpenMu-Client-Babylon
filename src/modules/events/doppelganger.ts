import { observable, runInAction } from 'mobx';
import { EventBus } from '../../core/eventBus';
import { ENUM_WORLD } from '../../core/types';
import { Session } from '../session';
import { addNotification, entryRefusalReason } from '../chat';
import { t, type TextKey } from '../../i18n';
import { DoppelgangerEnterRequestPacket } from '@versions/shared/packets/ClientToServerPackets';
import type { EventLayer } from './layer';

/**
 * Doppelganger: Lugard's gate window (`CNewUIDoppelGangerWindow`, NewUIDoppelGangerWindow.cpp) and,
 * for MekkaMU, the in-event clock. `NpcWindowResponse` (LugardDoppelgangerEntry) opens the window and
 * the Enter button sends `DoppelgangerEnterRequest`. Inside, OpenMU sends the event's state, the time
 * left, how many monsters reached the magic circle, the ice walker and the result (C1 BF 0E..14,
 * hand-written in `versions/season6/packets/doppelganger.ts`); the clock shows them with the phase,
 * counted from the start: one more monster per herd every three minutes.
 *
 * Driven by: `NpcWindowResponse` via `openDoppelganger`, the BF 0E..14 packets. Read by: the entry
 * window and the clock in `versions/shared/ui/windows/events`, and `npc_shop/net.ts` through the facade.
 */

// ---- 1. tuning -------------------------------------------------------------

/** The four arenas (`WD_65DOPPLEGANGER1 .. WD_68DOPPLEGANGER4`). */
const MAPS: ReadonlySet<ENUM_WORLD> = new Set([
  ENUM_WORLD.WD_65DOPPLEGANGER1,
  ENUM_WORLD.WD_66DOPPLEGANGER2,
  ENUM_WORLD.WD_67DOPPLEGANGER3,
  ENUM_WORLD.WD_68DOPPLEGANGER4,
]);

/** `BtnProcess`: "no inventory slot, take any Mirror of Dimensions". */
const NO_TICKET_SLOT = 0xff;

/** The server's herds grow at 3 and 6 minutes (`DoppelgangerEventDefinition.HerdSizes`). */
const PHASE_SECONDS = 180;
export const DOPPELGANGER_PHASES = 3;

/** The last path index, the magic circle (`IDoppelgangerEventViewPlugIn.MaximumPathPosition`). */
export const DOPPELGANGER_PATH_END = 22;

/** How long the result line stays up after the event. */
const RESULT_SECONDS = 12;
const MESSAGE_MS = 5000;

export const DOPPELGANGER_STATES = ['waiting', 'ready', 'playing', 'ended'] as const;
export type DoppelgangerState = (typeof DOPPELGANGER_STATES)[number];
export type DoppelgangerResult = 'success' | 'failed' | 'overrun';
const RESULTS: readonly DoppelgangerResult[] = ['success', 'failed', 'overrun'];

// ---- 2. state + readers ----------------------------------------------------

const state = observable(
  {
    open: false,
    // `SetRemainTime`: minutes until the gate opens; non-zero locks Enter.
    // The original reads it from a byte after the window id that OpenMU's
    // NpcWindowResponse does not carry, so it stays 0 (enterable).
    remainMinutes: 0,
  },
  {},
  { deep: false }
);

const hud = observable(
  {
    state: null as DoppelgangerState | null,
    /** Seconds left of the event, from the play info. */
    seconds: 0,
    /** Seconds since the state turned to playing. */
    elapsed: 0,
    goal: 0,
    maxGoal: 3,
    /** The leading monster's place on the path. */
    lead: 0,
    iceWalker: false,
    result: null as DoppelgangerResult | null,
    resultSeconds: 0,
  },
  {},
  { deep: false }
);

/** When Enter was pressed: a server line after it is the reason of a refusal. */
let requestedAt = 0;

/** Lugard's window: whether it is up and the Entry Time it shows. */
export function doppelgangerWindow(): { open: boolean; remainMinutes: number } {
  return { open: state.open, remainMinutes: state.remainMinutes };
}

export type DoppelgangerHud = {
  state: DoppelgangerState | null;
  seconds: number;
  phase: number;
  goal: number;
  maxGoal: number;
  lead: number;
  iceWalker: boolean;
  result: DoppelgangerResult | null;
};

/** The in-event clock: state, time left, phase, monsters at the circle, and the result after it. */
export function doppelgangerHud(): DoppelgangerHud {
  return {
    state: hud.state,
    seconds: Math.ceil(hud.seconds),
    phase: phaseOf(hud.elapsed),
    goal: hud.goal,
    maxGoal: hud.maxGoal,
    lead: hud.lead,
    iceWalker: hud.iceWalker,
    result: hud.result,
  };
}

/** The phase (1 to 3) after so many seconds of play. */
export function phaseOf(elapsedSeconds: number): number {
  return Math.min(DOPPELGANGER_PHASES, 1 + Math.floor(Math.max(0, elapsedSeconds) / PHASE_SECONDS));
}

/** `OpeningProcess`: unlock the Enter button and show the window. */
export function openDoppelganger(): void {
  runInAction(() => {
    state.remainMinutes = 0;
    state.open = true;
  });
}

export function closeDoppelganger(): void {
  runInAction(() => {
    state.open = false;
  });
}

/** `SendDoppelgangerEnterRequest(0xFF)`: the Enter button. */
export function enterDoppelganger(): void {
  if (state.remainMinutes !== 0) return;
  requestedAt = performance.now();
  const packet = DoppelgangerEnterRequestPacket.createPacket();
  packet.TicketItemSlot = NO_TICKET_SLOT;
  Session.sendToGS(packet.buffer);
}

function clearHud(keepResult: boolean): void {
  runInAction(() => {
    hud.state = null;
    hud.seconds = 0;
    hud.elapsed = 0;
    hud.goal = 0;
    hud.lead = 0;
    hud.iceWalker = false;
    if (!keepResult) {
      hud.result = null;
      hud.resultSeconds = 0;
    }
  });
}

function reset(): void {
  closeDoppelganger();
  // The result arrives just before the warp out, so it outlives the map change.
  clearHud(true);
}

function update(_map: ENUM_WORLD, dt: number): void {
  if (hud.state === null && hud.result === null) return;
  runInAction(() => {
    if (hud.state === 'playing') hud.elapsed += dt;
    if (hud.seconds > 0) hud.seconds = Math.max(0, hud.seconds - dt);
    if (hud.result !== null) {
      hud.resultSeconds -= dt;
      if (hud.resultSeconds <= 0) hud.result = null;
    }
  });
}

// ---- 3. packets ------------------------------------------------------------

/** Registers the Doppelganger listeners; the events module installs it (module.ts). */
export function installDoppelganger(): void {
  // 1 no mirror, 2 already running, 3 outlaw; 4 opens the gate again, 0 entered.
  EventBus.on('DoppelgangerEnterResult', packet => {
    const result = packet.getUint8(4);
    if (result === 4) {
      runInAction(() => (state.remainMinutes = 0));
      return;
    }
    if (result === 0) {
      closeDoppelganger();
      return;
    }
    // OpenMU's reason line when it sent one (a party already inside, the cooldown), else the original's text.
    const reason = result === 1 ? entryRefusalReason(performance.now(), requestedAt) : null;
    if (result <= 3) addNotification(reason ?? t(`event.dgEnter${result}` as TextKey), 'error', MESSAGE_MS);
  });

  EventBus.on('DoppelgangerStateUpdate', packet => {
    const next = DOPPELGANGER_STATES[packet.getUint8(4)] ?? null;
    runInAction(() => {
      if (next === 'playing' && hud.state !== 'playing') hud.elapsed = 0;
      if (next !== 'ended') {
        hud.result = null;
        hud.resultSeconds = 0;
      } else {
        // The play time stops with the event; the warp out follows on the server's exit time.
        hud.seconds = 0;
      }
      hud.state = next;
    });
  });

  EventBus.on('DoppelgangerPlayInfo', packet => {
    if (packet.byteLength < 6) return;
    const seconds = packet.getUint16(4, true);
    runInAction(() => {
      hud.seconds = seconds;
      if (hud.state === null) hud.state = 'playing';
    });
  });

  EventBus.on('DoppelgangerMonsterGoal', packet => {
    runInAction(() => {
      hud.maxGoal = packet.getUint8(4);
      hud.goal = packet.getUint8(5);
    });
  });

  EventBus.on('DoppelgangerMonsterPosition', packet => {
    runInAction(() => (hud.lead = Math.min(DOPPELGANGER_PATH_END, packet.getUint8(4))));
  });

  EventBus.on('DoppelgangerIceWalkerState', packet => {
    const appeared = packet.getUint8(4) === 0;
    runInAction(() => (hud.iceWalker = appeared));
    if (appeared) addNotification(t('event.dgIceWalker'), 'info', MESSAGE_MS);
  });

  EventBus.on('DoppelgangerResult', packet => {
    const result = RESULTS[packet.getUint8(4)] ?? 'failed';
    runInAction(() => {
      hud.result = result;
      hud.resultSeconds = RESULT_SECONDS;
      hud.state = 'ended';
      hud.seconds = 0;
    });
    addNotification(t(`event.dgResult.${result}` as TextKey), result === 'success' ? 'info' : 'error', MESSAGE_MS);
  });
}

// ---- 4. the layer ----------------------------------------------------------

export const doppelgangerLayer: EventLayer = {
  name: 'doppelganger',
  maps: MAPS,
  reset,
  update,
  state: () => ({ open: state.open, running: hud.state === 'playing' }),
};
