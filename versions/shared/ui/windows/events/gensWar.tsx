import { useEffect, useState } from 'react';
import { observer } from 'mobx-react-lite';
import { i18n, t } from '@/i18n';
import { gensWar, type GensWarBoard, type GensWarMember } from '@/modules/hero/hunting';

/** MekkaMU: the board is read again every 30 seconds while it shows. */
const REFRESH_MS = 30_000;

/** The board of the weekly gens war in Vulcanus, read while `watching`; null until the server answers. */
export function useGensWar(watching: boolean): GensWarBoard | null {
  const [board, setBoard] = useState<GensWarBoard | null>(null);
  useEffect(() => {
    if (!watching) return;
    let live = true;
    const read = () => { gensWar().then(next => { if (live) setBoard(next); }, () => {}); };
    read();
    const timer = window.setInterval(read, REFRESH_MS);
    return () => { live = false; window.clearInterval(timer); };
  }, [watching]);
  return board;
}

/** Duprian's part of the week's points, 0.5 while nobody has any. */
export function duprianShare(board: Pick<GensWarBoard, 'week'>): number {
  const { duprian, vanert } = board.week;
  return duprian + vanert > 0 ? duprian / (duprian + vanert) : 0.5;
}

export const gensName = (gens: 1 | 2) => t(gens === 1 ? 'gensWar.duprian' : 'gensWar.vanert');

/**
 * The tug of war: each gens' name on its side and a line in the middle; the leader's bar pushes from the
 * middle into the side of the gens that is losing.
 */
export const GensWarBar = observer(function GensWarBar({ board, onClick, pressed }: { board: GensWarBoard; onClick?: () => void; pressed?: boolean }) {
  const share = duprianShare(board);
  const number = (value: number) => value.toLocaleString(i18n.language);
  return <button type="button" className="gens-war" aria-pressed={pressed} onClick={onClick}
    aria-label={`${t('gensWar.title')}: ${gensName(1)} ${number(board.week.duprian)}, ${gensName(2)} ${number(board.week.vanert)}`}>
    <span className="gens-war-name" data-gens="1">{gensName(1)}<small>{number(board.week.duprian)}</small></span>
    <span className="gens-war-track" aria-hidden="true">
      <span className="gens-war-fill" data-gens="1" style={{ width: `${share * 100}%` }} />
      <span className="gens-war-fill" data-gens="2" style={{ width: `${(1 - share) * 100}%` }} />
      <span className="gens-war-middle" />
    </span>
    <span className="gens-war-name" data-gens="2">{gensName(2)}<small>{number(board.week.vanert)}</small></span>
  </button>;
});

const Ranking = observer(function Ranking({ gens, rows }: { gens: 1 | 2; rows: GensWarMember[] }) {
  return <section className="gens-war-ranking" data-gens={gens}>
    <h4>{gensName(gens)}</h4>
    {rows.length ? <ol>{rows.map(row => <li key={row.name}>
      <span>{row.place}. {row.name}</span>
      <b title={t('gensWar.contribution')}>{row.contribution.toLocaleString(i18n.language)}</b>
      <small>{t('gensWar.weekPoints', { points: row.week.toLocaleString(i18n.language) })}</small>
    </li>)}</ol> : <p>{t('gensWar.empty')}</p>}
  </section>;
});

/** The details of the war: the winner of the last week and its bonus, the end of this week, the character and both rankings. */
export const GensWarDetails = observer(function GensWarDetails({ board }: { board: GensWarBoard }) {
  const ends = new Date(board.weekEnds).toLocaleString(i18n.language, { weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  return <>
    <p>{t('gensWar.info')}</p>
    <p className="world-event-when">{board.winner
      ? t('gensWar.winner', { gens: gensName(board.winner), experience: board.bonus.experience, drop: board.bonus.drop })
      : t('gensWar.noWinner')}</p>
    <p className="world-event-when">{t('gensWar.weekEnds')} <time>{ends}</time></p>
    {board.me
      ? <p className="gens-war-me">{t('gensWar.me', { gens: gensName(board.me.gens), place: board.me.place, rank: board.me.rank,
        contribution: board.me.contribution.toLocaleString(i18n.language), points: board.me.week.toLocaleString(i18n.language) })}</p>
      : <p className="gens-war-me">{t('gensWar.notMember')}</p>}
    <div className="gens-war-rankings">
      <Ranking gens={1} rows={board.ranking.duprian} />
      <Ranking gens={2} rows={board.ranking.vanert} />
    </div>
  </>;
});
