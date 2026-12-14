import { observable, runInAction } from 'mobx';
import { ENUM_WORLD } from '../../core/types';
import { t } from '../../i18n';
import { addNotification } from '../chat';
import { enterTowerRequest, listenTower, type TowerEntrance, type TowerState, type TowerVisit } from '../hero/hunting';
import { Merchant } from '../npc_shop';
import type { EventLayer } from './layer';

/**
 * MekkaMU's infinite tower: the Tower Keeper's window and the clock shown inside. The server runs the
 * visit and sends its state over the hero channel (`hero/hunting.ts`); only the seconds are counted here.
 * Read by `versions/shared/ui/windows/events/towerWindow.tsx`.
 */

const MAPS: ReadonlySet<ENUM_WORLD> = new Set([ENUM_WORLD.WD_82TOWER]);
/** How long the line of a lost floor stays up, also after the way back to town. */
const LOST_SECONDS = 12;
const MESSAGE_MS = 5000;
/** How long the banner of a cleared floor stays in the middle of the screen. */
const BANNER_SECONDS = 6;

const state = observable(
  { entrance: null as TowerEntrance | null, visit: null as TowerVisit | null, seconds: 0, banner: null as TowerVisit | null },
  {},
  { deep: false }
);
/** When the visit's seconds end. The clock reads the time, because the frames stop in a background tab. */
let endsAt = 0;
let bannerEndsAt = 0;

/** The Tower Keeper's window, or null when it is closed. */
export function towerEntrance(): TowerEntrance | null {
  return state.entrance;
}

/** The visit and the seconds left, or null outside the tower. */
export function towerClock(): { visit: TowerVisit; seconds: number } | null {
  return state.visit && { visit: state.visit, seconds: Math.ceil(state.seconds) };
}

/** The cleared floor and its prize, for a few seconds in the middle of the screen. */
export function towerBanner(): TowerVisit | null {
  return state.banner;
}

export function closeTower(): void {
  runInAction(() => (state.entrance = null));
}

/** Why the server refused an entry, as the line the hero reads. */
function refusalText(refusal: string): string {
  switch (refusal) {
    case 'party': return t('event.towerParty');
    case 'noParty': return t('event.towerNoParty');
    case 'notMaster': return t('event.towerNotMaster');
    case 'partyAway': return t('event.towerPartyAway');
    default: return t('event.towerRefused');
  }
}

/** Enters the solo tower, or takes the party into the party tower. */
export async function enterTower(party = false): Promise<void> {
  const refusal = await enterTowerRequest(party).catch(() => 'failed');
  if (refusal === null) closeTower();
  else addNotification(refusalText(refusal), 'error', MESSAGE_MS);
}

function receive(next: TowerState): void {
  if (!next.inside) Merchant.dropNpcTalk();
  runInAction(() => {
    if (!next.inside) {
      state.entrance = next;
      return;
    }
    // The banner in the middle of the screen, once per floor.
    if (next.phase === 'cleared' && (state.visit?.phase !== 'cleared' || state.visit.floor !== next.floor)) {
      state.banner = next;
      bannerEndsAt = Date.now() + BANNER_SECONDS * 1000;
    }
    // It goes as soon as the next floor starts.
    if (next.phase !== 'cleared') state.banner = null;
    state.visit = next;
    state.seconds = next.phase === 'lost' ? LOST_SECONDS : next.seconds;
    endsAt = Date.now() + state.seconds * 1000;
  });
}

function update(map: ENUM_WORLD): void {
  if (state.banner && (Date.now() >= bannerEndsAt || !MAPS.has(map))) runInAction(() => (state.banner = null));
  if (!state.visit) return;
  runInAction(() => {
    state.seconds = Math.max(0, (endsAt - Date.now()) / 1000);
    const lost = state.visit?.phase === 'lost';
    if (lost ? state.seconds === 0 : !MAPS.has(map)) state.visit = null;
  });
}

/** Registers the tower's listener; the events module installs it (module.ts). */
export function installTower(): void {
  listenTower(receive);
}

export const towerLayer: EventLayer = {
  name: 'tower',
  update,
  reset: closeTower,
  state: () => ({ open: state.entrance !== null, running: state.visit !== null && state.visit.phase !== 'lost' }),
};
