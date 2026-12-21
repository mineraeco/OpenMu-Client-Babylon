import { observer } from 'mobx-react-lite';
import { useState } from 'react';
import { i18n, t } from '@/i18n';
import {
  acceptChallenge,
  cancelChallenge,
  coliseumBoard,
  coliseumNoticesOn,
  openChallenge,
  setColiseumNotices,
  watchFight,
} from '@/modules/events/coliseum';
import { ColiseumBetForm } from '../../windows/events/coliseumWindow';
import { RailWindow } from './railWindow';

const STAKES = [0, 100, 500, 1000];

/**
 * MekkaMU: the Coliseum on the side rail. The rule that matters on top (the rest folded), then two cards: a new
 * challenge with the open ones under it, and the fights to watch and bet on.
 */
export const ColiseumMenu = observer(function ColiseumMenu({ onClose }: { onClose: () => void }) {
  const board = coliseumBoard();
  const [stake, setStake] = useState('0');
  const [target, setTarget] = useState('');
  const [busy, setBusy] = useState(false);
  const run = (action: () => Promise<unknown>) => {
    setBusy(true);
    void action().finally(() => setBusy(false));
  };
  const mine = board?.challenges.find(c => c.mine);
  const stakeTag = (wcoin: number) => <b className={wcoin > 0 ? 'col-tag is-paid' : 'col-tag'}>
    {wcoin > 0 ? t('event.coliseumPaid', { wcoin: wcoin.toLocaleString(i18n.language) }) : t('event.coliseumFree')}</b>;
  return <RailWindow id="community-coliseum" title={t('event.coliseumTitle')} onClose={onClose}>
    {!board ? <p className="col-empty">{t('event.coliseumLoading')}</p> : <>
      <div className="col-head">
        <p>{t('event.coliseumRules', { rounds: board.rounds, minutes: board.minutes })}</p>
        <details className="col-rules">
          <summary>{t('event.coliseumRulesTitle')}</summary>
          <ul>
            <li>{t('event.coliseumRuleWait', { seconds: board.waitSeconds })}</li>
            <li>{t('event.coliseumRuleStart', { seconds: board.startSeconds })}</li>
            <li>{t('event.coliseumRuleStake', { max: board.maxStake })}</li>
            <li>{t('event.coliseumRuleLeave')}</li>
            <li>{t('event.coliseumRuleWatch', { max: board.maxBet })}</li>
          </ul>
        </details>
      </div>
      <div className="col-layout">
        <section className="col-card" aria-label={t('event.coliseumOpenList')}>
          {!mine && <form className="col-new" onSubmit={e => {
            e.preventDefault();
            run(() => openChallenge(Math.max(0, Math.floor(Number(stake) || 0)), target));
          }}>
            <header>{t('event.coliseumNew')}</header>
            <label className="col-field">
              <span>{t('event.coliseumStake')}</span>
              <input type="number" min={0} max={board.maxStake} step={1} value={stake} onChange={e => setStake(e.target.value)} />
            </label>
            <div className="col-chips">
              {STAKES.filter(value => value <= board.maxStake).map(value => <button key={value} type="button"
                className={Number(stake) === value ? 'active' : undefined} onClick={() => setStake(String(value))}>
                {value === 0 ? t('event.coliseumFree') : value.toLocaleString(i18n.language)}</button>)}
            </div>
            <label className="col-field">
              <span>{t('event.coliseumTarget')}</span>
              <input type="text" maxLength={10} value={target} onChange={e => setTarget(e.target.value)} />
            </label>
            <button type="submit" className="col-primary" disabled={busy}>{t('event.coliseumOpen')}</button>
          </form>}
          <header>{t('event.coliseumOpenList')}</header>
          {board.challenges.length === 0 ? <p className="col-empty">{t('event.coliseumNone')}</p> :
            <ul className="col-list">{board.challenges.map(c => <li key={c.id} className={c.mine ? 'is-mine' : c.forMe ? 'is-for-me' : undefined}>
              <span className="col-who"><b>{c.target ? `${c.name} → ${c.target}` : c.name}</b><small>{`${Math.max(0, c.seconds)}s`}</small></span>
              {stakeTag(c.stake)}
              {c.mine ? <button type="button" disabled={busy} onClick={() => run(cancelChallenge)}>{t('event.coliseumCancel')}</button>
                : <button type="button" className="col-primary" disabled={busy || (!!c.target && !c.forMe)} onClick={() => run(() => acceptChallenge(c.id))}>{t('event.coliseumAccept')}</button>}
            </li>)}</ul>}
          <label className="col-toggle">
            <input type="checkbox" checked={coliseumNoticesOn()} onChange={e => setColiseumNotices(e.target.checked)} />
            {t('event.coliseumNotices')}
          </label>
        </section>
        <section className="col-card" aria-label={t('event.coliseumLive')}>
          <header>
            <span>{t('event.coliseumLive')}</span>
            <small>{t('event.coliseumBalance', { wcoin: board.wcoin.toLocaleString(i18n.language) })}</small>
          </header>
          {board.fights.length === 0 ? <p className="col-empty col-empty-big">{t('event.coliseumNoFights')}</p> :
            <ul className="col-fights">{board.fights.map(f => <li key={f.id}>
              <div className="col-score">
                <span>{f.first}</span>
                <b>{f.wins[0]} <i>x</i> {f.wins[1]}</b>
                <span>{f.second}</span>
              </div>
              <div className="col-fight-meta">
                {stakeTag(f.stake)}
                <small>{t('event.coliseumSpectators', { count: f.spectators })}</small>
                {!f.mine && <button type="button" disabled={busy} onClick={() => run(() => watchFight(f.id))}>{t('event.coliseumWatch')}</button>}
              </div>
              <small className="col-pool">{t('event.coliseumPool', { first: f.pool[0], second: f.pool[1] })}</small>
              {f.bet ? <small className="col-bet-mine">{t('event.coliseumMyBet', { wcoin: f.bet.amount, name: f.bet.side === 0 ? f.first : f.second })}</small>
                : f.mine ? null
                : f.betsOpen ? <ColiseumBetForm fight={f.id} names={[f.first, f.second]} maxBet={board.maxBet} />
                : <small className="col-pool">{t('event.coliseumBetsClosed')}</small>}
            </li>)}</ul>}
        </section>
      </div>
    </>}
  </RailWindow>;
});
