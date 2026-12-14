import { observer } from 'mobx-react-lite';
import { useState } from 'react';
import { t } from '@/i18n';
import {
  acceptChallenge,
  coliseumFight,
  coliseumInvites,
  coliseumWatch,
  dismissInvite,
  leaveColiseum,
  placeBet,
  stakeText,
  watchArena,
  watchFight,
} from '@/modules/events/coliseum';

/** MekkaMU: the Coliseum over the game: the challenges to click, the fight's clock, the spectator's view and the big lines (`src/modules/events/coliseum.ts`). The window is on the side rail (`hud/community/coliseum.tsx`). */

/** The last seconds of a countdown shown big in the middle of the screen. */
const BIG_COUNTDOWN = 10;

function clock(seconds: number): string {
  return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
}

/** The challenges and fight starts over the game: one click accepts or goes to watch. */
export const ColiseumInvites = observer(() => {
  const invites = coliseumInvites();
  if (invites.length === 0) return null;
  return <div className="coliseum-invites" onPointerDown={e => e.stopPropagation()}>
    {invites.map(i => <div key={`${i.kind}${i.id}`} className="coliseum-invite" role="status">
      <span>{i.kind === 'open'
        ? t(i.target ? 'event.coliseumNoticeTarget' : 'event.coliseumNoticeOpen', { name: i.name, target: i.target ?? '', stake: stakeText(i.stake) })
        : t('event.coliseumNoticeStart', { name: i.name, target: i.target ?? '', stake: stakeText(i.stake) })}</span>
      <button type="button" onClick={() => void (i.kind === 'open' ? acceptChallenge(i.id) : watchFight(i.id))}>
        {t(i.kind === 'open' ? 'event.coliseumAccept' : 'event.coliseumWatch')}
      </button>
      <button type="button" className="coliseum-invite-close" aria-label={t('common.close')} onClick={() => dismissInvite(i.id, i.kind)}>×</button>
    </div>)}
  </div>;
});

/** A bet on one of the two fighters of a fight: the spectator's view and the Coliseum window both use it. */
export const ColiseumBetForm = observer(function ColiseumBetForm({ fight, names, maxBet }: { fight: number; names: readonly [string, string] | string[]; maxBet: number }) {
  const [side, setSide] = useState(0);
  const [amount, setAmount] = useState('100');
  const [busy, setBusy] = useState(false);
  return <form className="coliseum-bet" onSubmit={e => {
    e.preventDefault();
    setBusy(true);
    void placeBet(fight, side, Math.max(0, Math.floor(Number(amount) || 0))).finally(() => setBusy(false));
  }}>
    <select value={side} onChange={e => setSide(Number(e.target.value))} aria-label={t('event.coliseumBetOn')}>
      <option value={0}>{names[0]}</option>
      <option value={1}>{names[1]}</option>
    </select>
    <input type="number" min={1} max={maxBet} step={1} value={amount} aria-label={t('event.coliseumBetAmount')} onChange={e => setAmount(e.target.value)} />
    <button type="submit" disabled={busy}>{t('event.coliseumBet')}</button>
  </form>;
});

/** The spectator's view: the score, the clock, the bets of the spectators, the far view and the way out. */
export const ColiseumWatchPanel = observer(() => {
  const state = coliseumWatch();
  if (!state) return null;
  const { watch, seconds, countdown } = state;
  const waiting = watch.phase === 'countdown' && countdown > BIG_COUNTDOWN;
  const [first, second] = watch.names;
  const winner = watch.result === 'first' ? first : watch.result === 'second' ? second : null;
  return <aside className="kanturu-phase-clock coliseum-clock coliseum-watch" aria-label={t('event.coliseumWatching')} onPointerDown={e => e.stopPropagation()}>
    <header>
      <strong>{watch.result ? (winner ? t('event.coliseumWinner', { name: winner }) : t('event.coliseumDraw'))
        : waiting ? t('event.coliseumStartsIn', { time: clock(countdown) }) : t('event.coliseumRound', { round: watch.round, rounds: watch.rounds })}</strong>
      {watch.phase !== 'ended' && !waiting && <time>{clock(seconds)}</time>}
    </header>
    <div className="coliseum-score">
      <span>{first}</span><b>{watch.wins[0]} x {watch.wins[1]}</b><span>{second}</span>
    </div>
    <small>{t('event.coliseumPool', { first: watch.pool[0], second: watch.pool[1] })}</small>
    {watch.bet ? <small>{t('event.coliseumMyBet', { wcoin: watch.bet.amount, name: watch.names[watch.bet.side] })}</small>
      : watch.betsOpen ? <ColiseumBetForm fight={watch.id} names={watch.names} maxBet={watch.maxBet} />
      : watch.phase !== 'ended' && <small>{t('event.coliseumBetsClosed')}</small>}
    {watch.phase === 'ended' && watch.bet && <em>{watch.payout > 0 ? t('event.coliseumPayout', { wcoin: watch.payout }) : t('event.coliseumBetLost')}</em>}
    {watch.phase !== 'ended' && <div className="coliseum-watch-actions">
      <button type="button" onClick={watchArena}>{t('event.coliseumViewArena')}</button>
      <button type="button" onClick={leaveColiseum}>{t('event.coliseumLeave')}</button>
    </div>}
  </aside>;
});

const RESULTS = {
  win: () => t('event.coliseumWin'),
  loss: () => t('event.coliseumLoss'),
  draw: () => t('event.coliseumDraw'),
};

export const ColiseumClock = observer(() => {
  const state = coliseumFight();
  if (!state || state.fight.phase === 'arrival') return null;
  const { fight, seconds, countdown } = state;
  const waiting = fight.phase === 'countdown' && countdown > BIG_COUNTDOWN;
  return <aside className="kanturu-phase-clock coliseum-clock" aria-label={t('event.coliseumTitle')}>
    <header>
      <strong>{fight.result ? RESULTS[fight.result]() : waiting ? t('event.coliseumStartsIn', { time: clock(countdown) })
        : t('event.coliseumRound', { round: fight.round, rounds: fight.rounds })}</strong>
      {fight.phase !== 'ended' && !waiting && <time>{clock(seconds)}</time>}
    </header>
    <div className="coliseum-score">
      <span>{t('event.coliseumYou')}</span><b>{fight.wins[0]} x {fight.wins[1]}</b><span>{fight.enemy}</span>
    </div>
    <small>{stakeText(fight.stake)}</small>
  </aside>;
});

/** The countdown before a round: the minute of preparation, then the last seconds big. */
function CountdownBanner({ countdown, round, rounds }: { countdown: number; round: number; rounds: number }) {
  if (countdown > BIG_COUNTDOWN) {
    return <div className="tower-banner coliseum-banner is-prepare" role="status">
      <strong>{t('event.coliseumPrepare', { seconds: countdown })}</strong>
      <span>{t('event.coliseumRound', { round, rounds })}</span>
    </div>;
  }
  return <div className="tower-banner coliseum-banner" role="status" key={`c${countdown}`}>
    <strong>{countdown}</strong>
    <span>{t('event.coliseumRound', { round, rounds })}</span>
  </div>;
}

const StartBanner = () => <div className="tower-banner coliseum-banner is-start" role="status"><strong>{t('event.coliseumStart')}</strong></div>;

/** The spectator's countdown and START, the same as the fighters see. */
export const ColiseumWatchBanner = observer(() => {
  const state = coliseumWatch();
  if (!state) return null;
  const { watch, countdown, go } = state;
  if (watch.phase === 'countdown' && countdown > 0) return <CountdownBanner countdown={countdown} round={watch.round} rounds={watch.rounds} />;
  if (watch.phase === 'fight' && go) return <StartBanner />;
  return null;
});

/** The countdown, START, who took the round and the result, big over the middle of the screen. */
export const ColiseumBanner = observer(() => {
  const state = coliseumFight();
  if (!state) return null;
  const { fight, countdown, go, roundMine } = state;
  if (fight.phase === 'countdown' && countdown > 0) return <CountdownBanner countdown={countdown} round={fight.round} rounds={fight.rounds} />;
  if (fight.phase === 'fight' && go) return <StartBanner />;
  if (fight.phase === 'round') {
    return <div className="tower-banner coliseum-banner" role="status">
      <strong>{roundMine ? t('event.coliseumRoundWon') : t('event.coliseumRoundLost', { name: fight.enemy })}</strong>
      <span>{`${fight.wins[0]} x ${fight.wins[1]}`}</span>
    </div>;
  }
  if (fight.phase === 'ended' && fight.result) {
    const title = RESULTS[fight.result]();
    return <div className={`tower-banner coliseum-banner is-${fight.result}`} role="status">
      <strong>{title}</strong>
      <span>{`${fight.wins[0]} x ${fight.wins[1]} · ${fight.enemy}`}</span>
      {fight.prize > 0 && <em>{t('event.coliseumPrize', { wcoin: fight.prize })}</em>}
    </div>;
  }
  return null;
});
