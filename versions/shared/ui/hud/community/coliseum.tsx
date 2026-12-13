import { observer } from 'mobx-react-lite';
import { useState } from 'react';
import { t } from '@/i18n';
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

/** MekkaMU: the Coliseum on the side rail: the rules over two columns, the challenges on the left, the fights to watch and bet on on the right. */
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
  return <RailWindow id="community-coliseum" title={t('event.coliseumTitle')} onClose={onClose}>
    {!board ? <p className="coliseum-wait">{t('event.coliseumLoading')}</p> : <>
      <details className="coliseum-rules">
        <summary>{t('event.coliseumRulesTitle')}</summary>
        <ul>
          <li>{t('event.coliseumRules', { rounds: board.rounds, minutes: board.minutes })}</li>
          <li>{t('event.coliseumRuleWait', { seconds: board.waitSeconds })}</li>
          <li>{t('event.coliseumRuleStart', { seconds: board.startSeconds })}</li>
          <li>{t('event.coliseumRuleStake', { max: board.maxStake })}</li>
          <li>{t('event.coliseumRuleLeave')}</li>
          <li>{t('event.coliseumRuleWatch', { max: board.maxBet })}</li>
        </ul>
      </details>
      <div className="coliseum-columns">
        <section aria-label={t('event.coliseumOpenList')}>
          <h3>{t('event.coliseumOpenList')}</h3>
          {board.challenges.length === 0 ? <p className="coliseum-none">{t('event.coliseumNone')}</p> :
            <ul className="coliseum-list">{board.challenges.map(c => <li key={c.id}>
              <span>{c.target ? `${c.name} → ${c.target}` : c.name}<small>{`${Math.max(0, c.seconds)}s`}</small></span>
              <b className={c.stake > 0 ? 'coliseum-tag is-paid' : 'coliseum-tag'}>{c.stake > 0 ? t('event.coliseumPaid', { wcoin: c.stake }) : t('event.coliseumFree')}</b>
              {c.mine ? <button type="button" disabled={busy} onClick={() => run(cancelChallenge)}>{t('event.coliseumCancel')}</button>
                : <button type="button" disabled={busy || (!!c.target && !c.forMe)} onClick={() => run(() => acceptChallenge(c.id))}>{t('event.coliseumAccept')}</button>}
            </li>)}</ul>}
          {!mine && <form className="coliseum-form" onSubmit={e => {
            e.preventDefault();
            run(() => openChallenge(Math.max(0, Math.floor(Number(stake) || 0)), target));
          }}>
            <h3>{t('event.coliseumNew')}</h3>
            <label>{t('event.coliseumStake')}
              <input type="number" min={0} max={board.maxStake} step={1} value={stake} onChange={e => setStake(e.target.value)} />
            </label>
            <label>{t('event.coliseumTarget')}
              <input type="text" maxLength={10} value={target} onChange={e => setTarget(e.target.value)} />
            </label>
            <button type="submit" disabled={busy}>{t('event.coliseumOpen')}</button>
          </form>}
          <label className="coliseum-toggle">
            <input type="checkbox" checked={coliseumNoticesOn()} onChange={e => setColiseumNotices(e.target.checked)} />
            {t('event.coliseumNotices')}
          </label>
        </section>
        <section aria-label={t('event.coliseumLive')}>
          <h3>{t('event.coliseumLive')}</h3>
          {board.fights.length === 0 ? <p className="coliseum-none">{t('event.coliseumNoFights')}</p> :
            <ul className="coliseum-fights">{board.fights.map(f => <li key={f.id}>
              <div className="coliseum-fight-head">
                <span className="coliseum-fight-score">{`${f.first} ${f.wins[0]} x ${f.wins[1]} ${f.second}`}</span>
                {!f.mine && <button type="button" disabled={busy} onClick={() => run(() => watchFight(f.id))}>{t('event.coliseumWatch')}</button>}
              </div>
              <div className="coliseum-fight-meta">
                <b className={f.stake > 0 ? 'coliseum-tag is-paid' : 'coliseum-tag'}>{f.stake > 0 ? t('event.coliseumPaid', { wcoin: f.stake }) : t('event.coliseumFree')}</b>
                <small>{t('event.coliseumSpectators', { count: f.spectators })}</small>
              </div>
              <small>{t('event.coliseumPool', { first: f.pool[0], second: f.pool[1] })}</small>
              {f.bet ? <small className="coliseum-fight-bet">{t('event.coliseumMyBet', { wcoin: f.bet.amount, name: f.bet.side === 0 ? f.first : f.second })}</small>
                : f.mine ? null
                : f.betsOpen ? <ColiseumBetForm fight={f.id} names={[f.first, f.second]} maxBet={board.maxBet} />
                : <small className="coliseum-fight-closed">{t('event.coliseumBetsClosed')}</small>}
            </li>)}</ul>}
          <small className="coliseum-balance">{t('event.coliseumBalance', { wcoin: board.wcoin })}</small>
        </section>
      </div>
    </>}
  </RailWindow>;
});
