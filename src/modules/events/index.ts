import type { ENUM_WORLD } from '../../core/types';
import { Merchant } from '../npc_shop';
import { Session } from '../session';
import { CloseNpcRequestPacket } from '@versions/shared/packets/ClientToServerPackets';
import type { Item } from '../../ecs/world';
import type { EventEntryState, EventLayer } from './layer';
import { EVENT_LAYERS } from './layers';
import {
  archangelDialog,
  bloodCastleWindow,
  closeBloodCastle,
  enterBloodCastle,
  openBloodCastle,
} from './bloodCastle';
import {
  closeDevilSquare,
  devilSquareWindow,
  enterDevilSquare,
  openDevilSquare,
} from './devilSquare';
import {
  askChaosCastleOpening,
  closeChaosCastlePrompt,
  enterChaosCastle,
} from './chaosCastle';
import {
  answerDuelRequest,
  closeDuelWatch,
  duelWatchWindow,
  joinDuelChannel,
  openDuelWatch,
  quitDuelChannel,
} from './duel';
import {
  closeDoppelganger,
  doppelgangerWindow,
  enterDoppelganger,
  openDoppelganger,
} from './doppelganger';
import {
  closeImperialGuardian,
  enterImperialGuardian,
  imperialGuardianWindow,
  openImperialGuardian,
} from './imperialGuardian';
import { closeTower, towerEntrance } from './tower';
import { casinoState, closeCasino } from './casino';
import { bichoState, closeBicho } from './bicho';
import { closeLoans, loanState } from './loans';
import { closeGoldenArcher } from './goldenArcher';
import { closeKanturu, kanturuDialog } from './kanturu';
import { castleSiegeWindow, closeCastleSiege, openCastleSiege } from './castleSiege';
import { castleSenior, closeCastleSenior, closeLandOfTrialsGuard, landOfTrialsGuard, openCastleSenior } from './castleSenior';
import { matchCountdownLine } from './matchNotices';

export type { EventLayer, EventEntryState } from './layer';

/**
 * The events layer: Blood Castle, Devil Square, Chaos Castle and the lines
 * they share, behind one object. Copy `_template.ts` when adding to it.
 *
 * The game talks to `events.update` once a frame (`ecs/systems/eventSystem.ts`)
 * and `events.reset` on a map change (`controllers/terrain/loadMapIntoScene.ts`); both
 * fan out over `EVENT_LAYERS` (`layers.ts`), the only list of events in the
 * codebase. The commands below are what `npc_shop/net.ts` (NPC windows) and the
 * inventory (tickets) call; the HUD reads the entry files directly.
 */
class Events {
  private readonly layers: EventLayer[] = [...EVENT_LAYERS];

  /** Add an event at runtime (tools, experiments). Returns the unregister. */
  register(layer: EventLayer): () => void {
    this.layers.push(layer);
    return () => {
      const i = this.layers.indexOf(layer);
      if (i >= 0) this.layers.splice(i, 1);
    };
  }

  /** Every event that exists on this map. */
  layersFor(map: ENUM_WORLD): EventLayer[] {
    return this.layers.filter(l => !l.maps || l.maps.has(map));
  }

  /** Step every layer. Call once a frame, before anything reads the events. */
  update(map: ENUM_WORLD, dt: number): void {
    for (const layer of this.layers) layer.update?.(map, dt);
  }

  /** Drop every layer's state. Call when the map changes. */
  reset(): void {
    for (const layer of this.layers) layer.reset?.();
  }

  // ---- readers -----------------------------------------------------------

  /** Every entry's snapshot, by name. */
  state(): Record<string, EventEntryState> {
    const out: Record<string, EventEntryState> = {};
    for (const layer of this.layers) out[layer.name] = layer.state();
    return out;
  }

  /** Any entry window or prompt is on screen (hot keys, inventory routing). */
  get anyOpen(): boolean {
    return this.layers.some(l => l.state().open);
  }

  /** The 30 s state countdown line, or null. */
  get countdownLine(): string | null {
    return matchCountdownLine();
  }

  // ---- commands ----------------------------------------------------------

  /**
   * A ticket item was double-clicked in the inventory. Returns true when an
   * entry took the item over, so the caller does not consume it.
   */
  useTicket(slot: number, item: Item): boolean {
    for (const layer of this.layers) {
      if (layer.useTicket?.(slot, item)) return true;
    }
    return false;
  }

  /**
   * The hero clicked an NPC. Returns true when an entry took the talk over
   * (the Crywolf statue), so no `TalkToNpcRequest` goes out.
   */
  useNpc(npc: { netId: number; name: string; npcType: number }): boolean {
    for (const layer of this.layers) {
      if (layer.useNpc?.(npc)) return true;
    }
    return false;
  }

  /** `NpcWindowResponse` BloodCastle: the Archangel messenger window. */
  openBloodCastle(): void {
    openBloodCastle();
  }

  /** `NpcWindowResponse` DevilSquare: Charon's window. */
  openDevilSquare(): void {
    openDevilSquare();
  }

  enterBloodCastle(grade: number): void {
    enterBloodCastle(grade);
  }

  /**
   * `ReceiveServerCommand` case 1: a numbered message box. True when an
   * event knows the number (the Blood Castle Archangel's answers).
   */
  serverMessageBox(dialog: number): boolean {
    return archangelDialog(dialog);
  }

  enterDevilSquare(grade: number): void {
    enterDevilSquare(grade);
  }

  /** The Chaos Castle prompt's OK. */
  enterChaosCastle(): void {
    enterChaosCastle();
  }

  /** The HUD schedule row for Chaos Castle: raise the same prompt. */
  askChaosCastleOpening(): void {
    askChaosCastleOpening();
  }

  /** `NpcWindowResponse` DoorkeeperTitusDuelWatch: the channel window. */
  openDuelWatch(): void {
    openDuelWatch();
  }

  /** The duel challenge prompt's OK / Cancel. */
  answerDuelRequest(accepted: boolean): void {
    answerDuelRequest(accepted);
  }

  /** A watch-window join button. */
  joinDuelChannel(channel: number): void {
    joinDuelChannel(channel);
  }

  /** The spectator bar's exit. */
  quitDuelChannel(): void {
    quitDuelChannel();
  }

  /** `NpcWindowResponse` CastleSiegeGuardsman: the guardsman's registration window. */
  openCastleSiege(): void {
    openCastleSiege();
  }

  /** `NpcWindowResponse` CastleSeniorNPC: the castle owner's management window. */
  openCastleSenior(): void {
    openCastleSenior();
  }

  /** `NpcWindowResponse` LugardDoppelgangerEntry: Lugard's gate window. */
  openDoppelganger(): void {
    openDoppelganger();
  }

  enterDoppelganger(): void {
    enterDoppelganger();
  }

  /** `NpcWindowResponse` JerintGaionEvententry: Jerint's Imperial Guardian card. */
  openImperialGuardian(): void {
    openImperialGuardian();
  }

  enterImperialGuardian(): void {
    enterImperialGuardian();
  }

  /**
   * `HideAll` for this layer: every entry window and prompt. The NPC entry
   * windows (`NpcWindowResponse` from Charon, the Archangel messenger or
   * Lugard) make closing one `SendCloseNpcRequest` as well
   * (`ProcessClosing`, like the shop / quest windows): OpenMU keeps the
   * character in `NpcDialogOpened` until `C1 03 31` arrives, and every later
   * `TalkToNpcRequest` is refused without an answer while it does. The
   * Chaos Castle prompt comes from a ticket, not an NPC.
   */
  closeAll(): void {
    // The Gateway Machine is an NPC too: OpenMU holds the character in
    // NpcDialogOpened until CloseNpcRequest arrives, and the 0xD1 handlers
    // check that assignment.
    const gateway = kanturuDialog().open;
    closeChaosCastlePrompt();
    // The guardsman's window sends its own CloseNpcRequest.
    if (castleSiegeWindow().open) closeCastleSiege();
    if (castleSenior().open) closeCastleSenior();
    if (landOfTrialsGuard()) closeLandOfTrialsGuard();
    // The Golden Archer dialog closes with its own packet (EventChipExitDialog).
    closeGoldenArcher();
    closeKanturu();
    if (!this.closeEntryWindows() && gateway) this.closeNpcTalk();
  }

  /**
   * The NPC entry windows (and Jerint's card), which a walk closes too (`UpdateSendMoveInterface`,
   * NewUISystem.cpp:2025); the Kanturu gateway and the Golden Archer stay. True when one was open.
   */
  closeEntryWindows(): boolean {
    // The Titus duel-watch window is an NPC window too: OpenMU pushes
    // `DuelStatus` only while the dialog is open, so closing it must send
    // `CloseNpcRequest` to stop the loop (`ClosingProcess`, NewUIDuelWatchWindow.cpp).
    const open =
      bloodCastleWindow().open ||
      devilSquareWindow().open ||
      duelWatchWindow().open ||
      doppelgangerWindow().open ||
      imperialGuardianWindow().open ||
      towerEntrance() !== null ||
      casinoState() !== null ||
      bichoState() !== null ||
      loanState() !== null;
    closeBloodCastle();
    closeDevilSquare();
    closeDuelWatch();
    closeDoppelganger();
    closeImperialGuardian();
    closeTower();
    closeCasino();
    closeBicho();
    closeLoans();
    if (open) this.closeNpcTalk();
    return open;
  }

  private closeNpcTalk(): void {
    if (!Session.isOffline) {
      Session.sendToGS(CloseNpcRequestPacket.createPacket().buffer);
    }
    Merchant.dropNpcTalk();
  }
}

export const events = new Events();

// A hot update that reaches this module must reload the page: Vite would
// otherwise re-execute it and hand later-loaded importers a second instance
// of this singleton.
const hot = (import.meta as { hot?: { decline(): void } }).hot;
if (hot) hot.decline();
