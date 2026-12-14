import { useEffect, useState } from 'react';
import { observer } from 'mobx-react-lite';
import { Hero } from '@/modules/hero';
import { serverSetting } from '@/modules/servers/serverManifest';
import { RailWindow } from './railWindow';
import type { CharacterClassNumber } from '@/core/types';
import { i18n, t } from '@/i18n';
import { classFamilyShortcuts, getClassName } from '@/modules/hero/characterStats';
import { characterRanking, formatCombatPower, guildRanking, killRanking, type CharacterLeaderboard, type GuildLeaderboard, type KillBoard, type KillLeaderboard, type RankingMode } from '@/modules/hero/hunting';

type MenuMode = RankingMode | 'guilds' | KillBoard;

const RankingResults = observer(function RankingResults({ classes, mode }: { classes: CharacterClassNumber[]; mode: RankingMode }) {
  const [board, setBoard] = useState<CharacterLeaderboard>();
  const [failed, setFailed] = useState(false);
  const [attempt, retry] = useState(0);
  useEffect(() => {
    let active = true;
    characterRanking(classes, mode).then(list => { if (active) setBoard(list); })
      .catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [classes, mode, attempt]);
  if (failed) return <button onClick={() => { setFailed(false); retry(n => n + 1); }}>{t('vip.retry')}</button>;
  if (!board) return <p className="ranking-message" role="status">{t('common.loading')}</p>;
  const { ranking: rows, own } = board;
  return <>
    {own && <section className="ranking-own" aria-label={t('ranking.yours')}>
      <h3>{t('ranking.yours')} <span>{Hero.name}</span></h3>
      <dl>{own.cp !== undefined && <div><dt>CP</dt><dd>{formatCombatPower(own.cp, i18n.language)}</dd></div>}<div><dt>{t('ranking.overall')}</dt><dd>#{own.overall}</dd></div>
        <div><dt>{getClassName(Hero.charClass)}</dt><dd>#{own.family}</dd></div></dl>
    </section>}
    {!rows.length ? <p className="ranking-message" role="status">{t('marketplace.noMatch')}</p> :
    <div className="ranking-scroll" onWheel={e => e.stopPropagation()} tabIndex={0}><table>
    <thead><tr><th>#</th><th>{t('characterInfo.title')}</th><th>{t('gm.live.col.class')}</th>{mode === 'cp' ? <th>CP</th> : <><th>R</th><th>{t('common.level')}</th><th>ML</th></>}</tr></thead>
    <tbody>{rows.map((row, i) => <tr key={row.name} className={row.name === Hero.name ? 'is-self' : undefined}>
      <td>{row.position ?? i + 1}</td><th scope="row">{row.name}</th><td>{getClassName(row.classNumber)}</td>{mode === 'cp' ? <td>{formatCombatPower(row.cp, i18n.language)}</td> : <><td>{row.resets}</td><td>{row.level}</td><td>{row.masterLevel}</td></>}
    </tr>)}</tbody>
  </table></div>}
  </>;
});

// The castle owner sits where the class filter is on the character boards.
const GuildResults = observer(function GuildResults() {
  const [board, setBoard] = useState<GuildLeaderboard>();
  const [failed, setFailed] = useState(false);
  const [attempt, retry] = useState(0);
  useEffect(() => {
    let active = true;
    guildRanking().then(list => { if (active) setBoard(list); })
      .catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [attempt]);
  if (failed) return <button onClick={() => { setFailed(false); retry(n => n + 1); }}>{t('vip.retry')}</button>;
  if (!board) return <p className="ranking-message" role="status">{t('common.loading')}</p>;
  const { ranking: rows, castleOwner: owner } = board;
  return <>
    <section className="ranking-own ranking-castle" aria-label={t('ranking.castleOwner')}>
      <h3>{t('ranking.castleOwner')}{owner && <span>{owner.name}</span>}</h3>
      {owner ? <dl><div><dt>CP</dt><dd>{formatCombatPower(owner.cp, i18n.language)}</dd></div>
        <div><dt>{t('ranking.members')}</dt><dd>{owner.members}</dd></div>
        {owner.master && <div><dt>{t('ranking.master')}</dt><dd>{owner.master}</dd></div>}</dl>
        : <p>{t('ranking.noCastleOwner')}</p>}
    </section>
    {!rows.length ? <p className="ranking-message" role="status">{t('marketplace.noMatch')}</p> :
    <div className="ranking-scroll" onWheel={e => e.stopPropagation()} tabIndex={0}><table>
    <thead><tr><th>#</th><th>{t('ranking.guild')}</th><th>CP</th><th>{t('ranking.members')}</th></tr></thead>
    <tbody>{rows.map(row => <tr key={row.name} className={row.name === owner?.name ? 'is-self' : undefined}>
      <td>{row.position}</td><th scope="row">{row.name}</th><td>{formatCombatPower(row.cp, i18n.language)}</td><td>{row.members}</td>
    </tr>)}</tbody>
  </table></div>}
  </>;
});

// The tower ranks by the highest cleared floor, the solo and the party tower apart. The Coliseum by the wins, then fewer losses. PK counts the kills that raised the PK level. Bosses sum the points of the bosses where the character dealt the most damage.
const KillResults = observer(function KillResults({ board: kind }: { board: KillBoard }) {
  const [weekly, setWeekly] = useState(false);
  const [party, setParty] = useState(false);
  const [board, setBoard] = useState<KillLeaderboard>();
  const [failed, setFailed] = useState(false);
  const [attempt, retry] = useState(0);
  useEffect(() => {
    let active = true;
    setBoard(undefined);
    killRanking(kind, weekly, party).then(list => { if (active) setBoard(list); })
      .catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [kind, weekly, party, attempt]);
  const scoreLabel = { pk: t('ranking.kills'), boss: t('ranking.points'), tower: t('ranking.floor'), coliseum: t('ranking.wins') }[kind];
  const fights = kind === 'coliseum';
  return <>
    {kind !== 'tower' && <div className="ranking-classes" role="group" aria-label={kind === 'pk' ? t('ranking.pk') : t('ranking.bosses')}>
      <button type="button" aria-pressed={!weekly} onClick={() => setWeekly(false)}>{t('ranking.allTime')}</button>
      <button type="button" aria-pressed={weekly} onClick={() => setWeekly(true)}>{t('ranking.week')}</button>
    </div>}
    {kind === 'tower' && <div className="ranking-classes" role="group" aria-label={t('ranking.tower')}>
      <button type="button" aria-pressed={!party} onClick={() => setParty(false)}>{t('event.towerSolo')}</button>
      <button type="button" aria-pressed={party} onClick={() => setParty(true)}>{t('event.towerGroup')}</button>
    </div>}
    {failed ? <button onClick={() => { setFailed(false); retry(n => n + 1); }}>{t('vip.retry')}</button>
      : !board ? <p className="ranking-message" role="status">{t('common.loading')}</p> : <>
    {board.own && <section className="ranking-own" aria-label={t('ranking.yours')}>
      <h3>{t('ranking.yours')} <span>{Hero.name}</span></h3>
      <dl><div><dt>{scoreLabel}</dt><dd>{board.own.score}</dd></div>
        {fights && <><div><dt>{t('ranking.losses')}</dt><dd>{board.own.losses ?? 0}</dd></div><div><dt>{t('ranking.draws')}</dt><dd>{board.own.draws ?? 0}</dd></div></>}
        <div><dt>{t('ranking.overall')}</dt><dd>#{board.own.overall}</dd></div></dl>
    </section>}
    {!board.ranking.length ? <p className="ranking-message" role="status">{t('marketplace.noMatch')}</p> :
    <div className="ranking-scroll" onWheel={e => e.stopPropagation()} tabIndex={0}><table>
    <thead><tr><th>#</th><th>{t('characterInfo.title')}</th><th>{t('gm.live.col.class')}</th>{fights && <th>{t('ranking.fights')}</th>}<th>{scoreLabel}</th>{kind === 'boss' && <th>{t('ranking.kills')}</th>}
      {fights && <><th>{t('ranking.losses')}</th><th>{t('ranking.draws')}</th></>}</tr></thead>
    <tbody>{board.ranking.map(row => <tr key={row.name} className={row.name === Hero.name ? 'is-self' : undefined}>
      <td>{row.position}</td><th scope="row">{row.name}</th><td>{getClassName(row.classNumber)}</td>{fights && <td>{row.fights ?? 0}</td>}<td>{row.score}</td>{kind === 'boss' && <td>{row.kills}</td>}
      {fights && <><td>{row.losses ?? 0}</td><td>{row.draws ?? 0}</td></>}
    </tr>)}</tbody>
  </table></div>}
  </>}
  </>;
});

export const RankingMenu = observer(function RankingMenu({ onClose }: { onClose: () => void }) {
  const [mode, setMode] = useState<MenuMode>('resets');
  const [classes, setClasses] = useState<CharacterClassNumber[]>([]);
  return <RailWindow id="community-ranking" title={t('ranking.title')} onClose={onClose}>
      {serverSetting('combatPowerRanking') && <div className="ranking-classes" role="group" aria-label="Ranking">
        <button type="button" aria-pressed={mode === 'resets'} onClick={() => setMode('resets')}>Resets</button>
        <button type="button" aria-pressed={mode === 'cp'} onClick={() => setMode('cp')}>CP</button>
        <button type="button" aria-pressed={mode === 'guilds'} onClick={() => setMode('guilds')}>{t('ranking.guilds')}</button>
        <button type="button" aria-pressed={mode === 'pk'} onClick={() => setMode('pk')}>{t('ranking.pk')}</button>
        <button type="button" aria-pressed={mode === 'boss'} onClick={() => setMode('boss')}>{t('ranking.bosses')}</button>
        <button type="button" aria-pressed={mode === 'tower'} onClick={() => setMode('tower')}>{t('ranking.tower')}</button>
        <button type="button" aria-pressed={mode === 'coliseum'} onClick={() => setMode('coliseum')}>{t('ranking.coliseum')}</button>
      </div>}
      {mode === 'guilds' ? <GuildResults /> : mode === 'pk' || mode === 'boss' || mode === 'tower' || mode === 'coliseum' ? <KillResults key={mode} board={mode} /> : <>
      <div className="ranking-classes" role="group" aria-label={t('gm.live.col.class')}>
        <button type="button" aria-pressed={!classes.length} onClick={() => setClasses([])}>{t('marketplace.cat.all')}</button>
        {classFamilyShortcuts.map(([label, id]) => <button type="button" key={id}
          title={getClassName(id)} aria-pressed={classes.includes(id)}
          onClick={() => setClasses(current => current.includes(id) ? current.filter(c => c !== id) : [...current, id])}>
          {label}
        </button>)}
      </div>
      <RankingResults key={mode + classes.join(',')} classes={classes} mode={mode} />
      </>}
  </RailWindow>;
});
