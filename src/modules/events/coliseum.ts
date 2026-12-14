import { observable, runInAction } from 'mobx';
import { viewArena } from '../../controllers/camera';
import { GameOptions, setGameOption } from '../../controllers/settings';
import { ENUM_WORLD } from '../../core/types';
import { t, type TextKey } from '../../i18n';
import { addNotification } from '../chat';
import { Notices } from '../chat/notices';
import { Hero } from '../hero';
import {
  coliseumBetRequest,
  coliseumRequest,
  listenColiseum,
  type ColiseumBoard,
  type ColiseumCommand,
  type ColiseumFight,
  type ColiseumNotice,
  type ColiseumState,
  type ColiseumWatch,
} from '../hero/hunting';
import type { EventLayer } from './layer';

/**
 * MekkaMU's Coliseum: its window on the side rail, the challenges over the game, the fight's clock, the
 * spectator's view and the big lines in the middle of the screen. The server runs the fights and sends
 * their state over the hero channel (`hero/hunting.ts`); only the seconds are counted here. Read by
 * `versions/shared/ui/windows/events/coliseumWindow.tsx`.
 */

const MAPS: ReadonlySet<ENUM_WORLD> = new Set([ENUM_WORLD.WD_83COLISEUM]);
/** The wait after arriving before the spectator's camera pulls back, after the warp's own camera reset. */
const ARENA_DELAY_MS = 500;
const MESSAGE_MS = 5000;
/** How long the result stays up, also after the way back to town. */
const RESULT_SECONDS = 10;
/** How long the big START stays up when a round starts. */
const GO_SECONDS = 2;
/** A fight is forgotten when the hero is this long off the Coliseum (the warp in takes a moment). */
const AWAY_SECONDS = 5;
/** How long the call to watch a fight which just started stays up. */
const START_SECONDS = 20;
/** The open window asks the server again this often, for the seconds and the fights. */
const REFRESH_MS = 3000;

const REFUSALS: Record<string, TextKey> = {
  busy: 'event.coliseumBusy',
  wcoin: 'event.coliseumWcoin',
  enemyBusy: 'event.coliseumEnemyBusy',
  enemyWcoin: 'event.coliseumEnemyWcoin',
  gone: 'event.coliseumGone',
  offline: 'event.coliseumOffline',
  open: 'event.coliseumAlready',
  stake: 'event.coliseumStakeLimit',
  notYou: 'event.coliseumNotYou',
  target: 'event.coliseumSelf',
  over: 'event.coliseumOver',
  full: 'event.coliseumFull',
  betsClosed: 'event.coliseumBetsClosed',
  bet: 'event.coliseumBetLimit',
  betTwice: 'event.coliseumBetTwice',
  notWatching: 'event.coliseumNotWatching',
  party: 'event.coliseumParty',
  ownFight: 'event.coliseumBetOwn',
  pair: 'event.coliseumPairLimit',
  ip: 'event.coliseumIpLimit',
};

/** A challenge or a fight start over the game, with its button. */
export type ColiseumInvite = { id: number; kind: 'open' | 'start'; name: string; target: string | null; stake: number; until: number };

const state = observable(
  {
    open: false,
    board: null as ColiseumBoard | null,
    fight: null as ColiseumFight | null,
    watch: null as ColiseumWatch | null,
    invites: [] as ColiseumInvite[],
    /** The side which took the last round: true for the hero. */
    roundMine: false,
    seconds: 0,
    countdown: 0,
    go: 0,
  },
  {},
  { deep: false }
);
let endsAt = 0;
let countdownEndsAt = 0;
let goEndsAt = 0;
let awaySince = 0;
let refresh: ReturnType<typeof setInterval> | undefined;

/** Whether the Coliseum window is open. */
export function coliseumOpen(): boolean {
  return state.open;
}

/** The content of the Coliseum window; null until the server answered. */
export function coliseumBoard(): ColiseumBoard | null {
  return state.open ? state.board : null;
}

export function toggleColiseum(open = !state.open): void {
  runInAction(() => (state.open = open));
  clearInterval(refresh);
  refresh = undefined;
  if (!open) return;
  void refreshColiseum();
  refresh = setInterval(() => void refreshColiseum(), REFRESH_MS);
}

export function closeColiseum(): void {
  if (state.open) toggleColiseum(false);
}

/** The hero's fight with its seconds, or null outside one. */
export function coliseumFight(): { fight: ColiseumFight; seconds: number; countdown: number; go: boolean; roundMine: boolean } | null {
  const fight = state.fight;
  return fight && { fight, seconds: Math.ceil(state.seconds), countdown: Math.ceil(state.countdown), go: state.go > 0, roundMine: state.roundMine };
}

/** The fight the hero watches, with its seconds, or null. */
export function coliseumWatch(): { watch: ColiseumWatch; seconds: number; countdown: number; go: boolean } | null {
  const watch = state.watch;
  return watch && { watch, seconds: Math.ceil(state.seconds), countdown: Math.ceil(state.countdown), go: state.go > 0 };
}

/** The other fighter while a fight runs: the one player the hero swings at without Ctrl. */
export function coliseumEnemyId(): number | null {
  const fight = state.fight;
  return fight && fight.phase !== 'ended' ? fight.enemyId : null;
}

/** The challenges and fight starts shown over the game, when the notices are on. */
export function coliseumInvites(): readonly ColiseumInvite[] {
  return GameOptions.coliseumNotices ? state.invites : [];
}

export function dismissInvite(id: number, kind: ColiseumInvite['kind']): void {
  runInAction(() => (state.invites = state.invites.filter(i => i.id !== id || i.kind !== kind)));
}

export function coliseumNoticesOn(): boolean {
  return GameOptions.coliseumNotices;
}

export function setColiseumNotices(on: boolean): void {
  setGameOption('coliseumNotices', on);
}

export function refusalText(refusal: string, max = 0): string {
  return t(REFUSALS[refusal] ?? 'event.coliseumFailed', { max });
}

async function send(command: ColiseumCommand): Promise<boolean> {
  const reply = await coliseumRequest(command).catch(() => null);
  if (!reply) {
    if (command.op !== 'coliseum') addNotification(t('event.coliseumFailed'), 'error', MESSAGE_MS);
    return false;
  }
  if (reply.refusal) {
    const max = reply.refusal === 'bet' ? reply.board.maxBet : reply.board.maxStake;
    addNotification(refusalText(reply.refusal, max), 'error', MESSAGE_MS);
  }
  runInAction(() => (state.board = reply.board));
  return reply.refusal === null;
}

export function openChallenge(stake: number, target: string): Promise<boolean> {
  return send({ op: 'coliseumOpen', stake, ...(target.trim() ? { name: target.trim() } : {}) });
}

export function cancelChallenge(): Promise<boolean> {
  return send({ op: 'coliseumCancel' });
}

export async function acceptChallenge(id: number): Promise<void> {
  dismissInvite(id, 'open');
  if (await send({ op: 'coliseumAccept', challenge: id })) closeColiseum();
}

/** Goes into a running fight to watch it. */
export async function watchFight(id: number): Promise<void> {
  dismissInvite(id, 'start');
  if (await send({ op: 'coliseumWatch', challenge: id })) closeColiseum();
}

/** A bet on a fighter (side 0 or 1) of a fight, watching it or from the window. */
export async function placeBet(fight: number, side: number, amount: number): Promise<boolean> {
  const refusal = await coliseumBetRequest({ op: 'coliseumBet', challenge: fight, side, stake: amount }).catch(() => 'failed');
  if (refusal) addNotification(refusalText(refusal, state.watch?.maxBet ?? state.board?.maxBet ?? 0), 'error', MESSAGE_MS);
  else if (!state.watch) void refreshColiseum();
  return refusal === null;
}

/** Back to the far view of the fight, after the spectator moved the camera. */
export function watchArena(): void {
  viewArena();
}

export function leaveColiseum(): void {
  void coliseumBetRequest({ op: 'coliseumLeave' }).catch(() => null);
}

export function refreshColiseum(): Promise<boolean> {
  return send({ op: 'coliseum' });
}

/** The stake as the notices write it: "500 WCoin", or "free". */
export function stakeText(stake: number): string {
  return stake > 0 ? `${stake} WCoin` : t('event.coliseumFree');
}

/** How a bet made from the window went, for its bettor only: even with the notices off. */
function betResult(notice: ColiseumNotice): void {
  const fight = { first: notice.name, second: notice.target ?? '', wcoin: notice.stake };
  const text = notice.draw ? t('event.coliseumBetRefund', fight)
    : notice.payout ? t('event.coliseumBetWon', { ...fight, wcoin: notice.payout }) : t('event.coliseumBetLostAway', fight);
  addNotification(text, notice.payout ? 'info' : 'error', MESSAGE_MS);
}

function announce(notice: ColiseumNotice): void {
  if (!GameOptions.coliseumNotices) return;
  const target = notice.target ?? '';
  const me = Hero.name;
  if ((notice.kind === 'open' || notice.kind === 'start') && notice.id !== undefined) {
    // A challenge for someone else, or the hero's own one, has nothing to click.
    if (notice.kind === 'open' && (notice.name === me || (notice.target && notice.target !== me))) return;
    // A fight which started closes the challenges of its fighters.
    if (notice.kind === 'start') {
      const fighters = [notice.name, notice.target];
      runInAction(() => (state.invites = state.invites.filter(i => i.kind !== 'open' || !fighters.includes(i.name))));
      if (fighters.includes(me)) return;
    }
    const seconds = notice.kind === 'open' ? notice.seconds ?? START_SECONDS : START_SECONDS;
    const invite: ColiseumInvite = { id: notice.id, kind: notice.kind, name: notice.name, target: notice.target, stake: notice.stake, until: Date.now() + seconds * 1000 };
    runInAction(() => (state.invites = [...state.invites.filter(i => i.id !== invite.id || i.kind !== invite.kind), invite]));
    return;
  }
  if (notice.kind !== 'result') return;
  const score = (notice.wins ?? []).join(' x ');
  Notices.create(t(notice.draw ? 'event.coliseumNoticeDraw' : 'event.coliseumNoticeWin', { name: notice.name, target, score }));
}

function startClock(seconds: number, countdown: number): void {
  state.seconds = seconds;
  state.countdown = countdown;
  endsAt = Date.now() + seconds * 1000;
  countdownEndsAt = Date.now() + countdown * 1000;
  awaySince = 0;
}

function startGo(): void {
  goEndsAt = Date.now() + GO_SECONDS * 1000;
  state.go = GO_SECONDS;
}

function receive(next: ColiseumState): void {
  if (next.notice?.kind === 'bet') betResult(next.notice);
  else if (next.notice) announce(next.notice);
  if (next.refusal) addNotification(refusalText(next.refusal), 'error', MESSAGE_MS);
  if (next.board) runInAction(() => (state.board = next.board ?? null));
  if (next.watch !== undefined) {
    const watch = next.watch;
    runInAction(() => {
      // Leaving the map ends the view, but a result stays up a little while.
      if (!watch) {
        if (state.watch?.phase !== 'ended') state.watch = null;
        return;
      }
      if (watch.phase === 'fight' && state.watch?.phase !== 'fight') startGo();
      state.watch = watch;
      startClock(watch.phase === 'ended' ? RESULT_SECONDS : watch.seconds, watch.countdown);
    });
  }
  const fight = next.fight;
  if (!fight) return;
  runInAction(() => {
    const before = state.fight;
    if (fight.phase === 'round') state.roundMine = !before || fight.wins[0] > before.wins[0];
    if (fight.phase === 'fight' && before?.phase !== 'fight') startGo();
    state.open = false;
    state.watch = null;
    state.fight = fight;
    startClock(fight.phase === 'ended' ? RESULT_SECONDS : fight.seconds, fight.countdown);
  });
}

/** When the hero came into the Coliseum (0 outside), and whether the spectator's far view is set. */
let arrivedAt = 0;
let arenaShown = false;

/** A spectator sees the whole fight from behind the rail: the far view, once the warp has settled the camera. */
function showArena(map: ENUM_WORLD, now: number): void {
  if (!MAPS.has(map)) {
    arrivedAt = 0;
    arenaShown = false;
    return;
  }
  if (!arrivedAt) arrivedAt = now;
  if (arenaShown || !state.watch || now - arrivedAt < ARENA_DELAY_MS) return;
  arenaShown = true;
  viewArena();
}

function update(map: ENUM_WORLD): void {
  const now = Date.now();
  showArena(map, now);
  if (state.invites.some(i => i.until <= now)) runInAction(() => (state.invites = state.invites.filter(i => i.until > now)));
  const phase = state.fight?.phase ?? state.watch?.phase;
  if (!phase) return;
  runInAction(() => {
    state.seconds = Math.max(0, (endsAt - now) / 1000);
    state.countdown = Math.max(0, (countdownEndsAt - now) / 1000);
    state.go = Math.max(0, (goEndsAt - now) / 1000);
    if (phase === 'ended') {
      if (state.seconds === 0) state.fight = state.watch = null;
      return;
    }
    if (MAPS.has(map)) awaySince = 0;
    else if (!awaySince) awaySince = now;
    else if (now - awaySince > AWAY_SECONDS * 1000) state.fight = state.watch = null;
  });
}

/** Registers the Coliseum's listener; the events module installs it (module.ts). */
export function installColiseum(): void {
  listenColiseum(receive);
}

export const coliseumLayer: EventLayer = {
  name: 'coliseum',
  update,
  reset: () => {
    closeColiseum();
    runInAction(() => (state.invites = []));
  },
  state: () => ({ open: state.open, running: (state.fight !== null && state.fight.phase !== 'ended') || state.watch !== null }),
};
