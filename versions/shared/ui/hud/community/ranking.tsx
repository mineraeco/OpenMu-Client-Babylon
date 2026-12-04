import { useEffect, useState } from 'react';
import { observer } from 'mobx-react-lite';
import { Hero } from '@/modules/hero';
import { serverSetting } from '@/modules/servers/serverManifest';
import { RailWindow } from './railWindow';
import type { CharacterClassNumber } from '@/core/types';
import { i18n, t } from '@/i18n';
import { classFamilyShortcuts, getClassName } from '@/modules/hero/characterStats';
import { characterRanking, formatCombatPower, type CharacterLeaderboard, type RankingMode } from '@/modules/hero/hunting';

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

export const RankingMenu = observer(function RankingMenu({ onClose }: { onClose: () => void }) {
  const [mode, setMode] = useState<RankingMode>('resets');
  const [classes, setClasses] = useState<CharacterClassNumber[]>([]);
  return <RailWindow id="community-ranking" title="Ranking" onClose={onClose}>
      {serverSetting('combatPowerRanking') && <div className="ranking-classes" role="group" aria-label="Ranking">
        <button type="button" aria-pressed={mode === 'resets'} onClick={() => setMode('resets')}>Resets</button>
        <button type="button" aria-pressed={mode === 'cp'} onClick={() => setMode('cp')}>CP</button>
      </div>}
      <div className="ranking-classes" role="group" aria-label={t('gm.live.col.class')}>
        <button type="button" aria-pressed={!classes.length} onClick={() => setClasses([])}>{t('marketplace.cat.all')}</button>
        {classFamilyShortcuts.map(([label, id]) => <button type="button" key={id}
          title={getClassName(id)} aria-pressed={classes.includes(id)}
          onClick={() => setClasses(current => current.includes(id) ? current.filter(c => c !== id) : [...current, id])}>
          {label}
        </button>)}
      </div>
      <RankingResults key={mode + classes.join(',')} classes={classes} mode={mode} />
  </RailWindow>;
});
