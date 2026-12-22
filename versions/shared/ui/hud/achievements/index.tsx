import { useCallback, useEffect, useRef, useState } from 'react';
import { observer } from 'mobx-react-lite';
import { i18n, t, type TextKey } from '@/i18n';
import { localisedItemName } from '@/controllers/assets/mu';
import { itemDef } from '@/controllers/item_rules/itemStats';
import { Hero, refreshTitle, setHeroTitleBonus } from '@/modules/hero';
import {
  achievementBoard,
  claimAchievement,
  showAchievementTitle,
  type Achievement,
  type AchievementBoard,
  type AchievementPrize,
  type AchievementRefusal,
  type AchievementTitleBonus,
} from '@/modules/hero/hunting';
import { monsterName, titleText } from './titleText';
import { spotMapName } from '../community/spotLabels';

/** The sections of the tab, in order; a Spots monster's achievement goes under hunting, by map. */
type Section = 'progress' | 'bosses' | 'pvp' | 'events' | 'jewels' | 'hunting' | 'titles';
const SECTIONS: readonly Section[] = ['progress', 'bosses', 'pvp', 'events', 'jewels', 'hunting', 'titles'];
const MINI_BOSSES = new Set(['iceQueen', 'gorgon', 'hydra', 'balrog']);

function sectionOf(achievement: Achievement): Exclude<Section, 'titles'> {
  switch (achievement.kind) {
    case 'Resets':
    case 'TowerFloor':
    case 'Zen':
    case 'WCoinSpent':
    case 'Casino':
    case 'Bicho':
      return 'progress';
    case 'BossKills':
    case 'AllBosses':
      return 'bosses';
    case 'PlayerKills':
    case 'ColiseumWins':
      return 'pvp';
    case 'Event':
      return 'events';
    case 'Jewels':
      return 'jewels';
    default:
      return MINI_BOSSES.has(achievement.id) ? 'bosses' : 'hunting';
  }
}

/** The next star whose prize waits, or 0. */
function claimable(achievement: Achievement): number {
  for (let star = 1; star <= achievement.stars; star++) {
    const prize = achievement.prizes[star - 1];
    if (!achievement.claimed.includes(star) && prize && (prize.wcoin > 0 || prize.items.length > 0)) return star;
  }
  return 0;
}

/** The loose jewel of each jewel achievement (`AchievementPlugIn.JewelOf`), named like the item in the current language. */
const JEWEL_ITEMS: Readonly<Record<string, readonly [number, number]>> = {
  bless: [14, 13], soul: [14, 14], life: [14, 16], creation: [14, 22], guardian: [14, 31], harmony: [14, 42], chaos: [12, 15],
};

function achievementName(achievement: Achievement): string {
  const jewel = achievement.kind === 'Jewels' ? JEWEL_ITEMS[achievement.id] : undefined;
  if (jewel) return itemName(jewel[0], jewel[1]);
  // MekkaMU: the hunting of a whole map, listed first under its map.
  if (achievement.kind === 'MapCollection' && achievement.map !== null) {
    return t('ach.mapCollection', { map: spotMapName(achievement.map, achievement.name ?? undefined) });
  }
  return achievement.monster !== null
    ? monsterName(achievement.monster, achievement.name)
    : t(('ach.' + achievement.id) as TextKey);
}

function itemName(group: number, num: number) {
  return localisedItemName(group, num) ?? itemDef(group, num)?.name ?? group + '/' + num;
}

/** The jewel bundles (group 12) hold ten jewels a level, from ten at level 0. */
const BUNDLES = new Set([30, 31, 136, 137, 138, 139, 140, 141]);

function prizeText(prize: AchievementPrize | undefined): string {
  if (!prize) return '';
  const parts = prize.items.map(([group, num, level, count]) =>
    count + ' × ' + itemName(group, num) + (group === 12 && BUNDLES.has(num) ? ` (${(level + 1) * 10})` : ''));
  if (prize.wcoin > 0) parts.push(prize.wcoin.toLocaleString(i18n.language) + ' WCoin');
  return parts.join(' + ');
}

/** The bonus of a title, as "+2% XP · +400 HP". */
/** The bonus of all the earned titles together: they add up. */
function totalBonus(titles: AchievementTitleBonus[]): AchievementTitleBonus {
  const sum = (key: 'experience' | 'zen' | 'attack' | 'defense' | 'health' | 'mana') => titles.reduce((total, title) => total + title[key], 0);
  return { ...titles[0], experience: sum('experience'), zen: sum('zen'), attack: sum('attack'), defense: sum('defense'), health: sum('health'), mana: sum('mana') };
}

/** Whether the title gives any bonus: the Spots monster titles are only the name. */
function hasBonus(title: AchievementTitleBonus): boolean {
  return !!(title.experience || title.zen || title.attack || title.defense || title.health || title.mana);
}

export function titleBonusText(title: AchievementTitleBonus): string {
  const parts: string[] = [];
  if (title.experience) parts.push(`+${title.experience}% XP`);
  if (title.zen) parts.push(`+${title.zen}% Zen`);
  if (title.attack) parts.push(`+${title.attack} ${t('ach.attack')}`);
  if (title.defense) parts.push(`+${title.defense} ${t('ach.defense')}`);
  if (title.health) parts.push(`+${title.health} HP`);
  if (title.mana) parts.push(`+${title.mana} MP`);
  return parts.join(' · ') || t('ach.noBonus');
}

const compact = () => new Intl.NumberFormat(i18n.language, { notation: 'compact', maximumFractionDigits: 1 });

/** Achievements with a prize to claim first, the rest in their own order; a claimed one goes back to its place. */
function readyFirst(list: Achievement[]): Achievement[] {
  return [...list].sort((a, b) => Number(claimable(b) > 0) - Number(claimable(a) > 0));
}

/**
 * The achievements of the character and whether a prize waits: refreshed every minute for the badge,
 * and every few seconds while the tab is open (`live`), so the counts follow the hunt.
 */
export function useAchievements(live = false) {
  const [board, setBoard] = useState<AchievementBoard>();
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);
  const [refusal, setRefusal] = useState<AchievementRefusal | null>(null);
  const mounted = useRef(true);

  const refresh = useCallback(async () => {
    try {
      const next = await achievementBoard();
      if (mounted.current) {
        setBoard(next);
        setError(false);
      }
    } catch {
      if (mounted.current) setError(true);
    }
  }, []);

  useEffect(() => {
    mounted.current = true;
    const first = window.setTimeout(refresh, 0);
    const timer = window.setInterval(refresh, live ? 5000 : 60000);
    return () => {
      mounted.current = false;
      window.clearTimeout(first);
      window.clearInterval(timer);
    };
  }, [refresh, live]);

  async function act(run: () => Promise<{ board: AchievementBoard; refusal: AchievementRefusal | null }>) {
    setBusy(true);
    setRefusal(null);
    try {
      const reply = await run();
      if (!mounted.current) return;
      setBoard(reply.board);
      setRefusal(reply.refusal);
      setError(false);
    } catch {
      if (mounted.current) setError(true);
    } finally {
      if (mounted.current) setBusy(false);
    }
  }

  const claim = (achievement: string, star: number) => act(() => claimAchievement(achievement, star));
  const wear = async (achievement: string) => {
    await act(() => showAchievementTitle(achievement));
    refreshTitle(Hero.name);
  };
  const ready = !!board?.achievements.some(a => claimable(a) > 0);
  // Every earned title gives its bonus (they add up); the shown one is only the name above the head.
  const earned = board?.achievements.flatMap(a => a.title && a.stars === a.goals.length ? [a.title] : []) ?? [];
  const attack = earned.reduce((sum, title) => sum + title.attack, 0);
  const defense = earned.reduce((sum, title) => sum + title.defense, 0);
  useEffect(() => {
    if (board) setHeroTitleBonus(attack, defense);
  }, [board, attack, defense]);
  return { board, error, busy, refusal, ready, refresh, claim, wear };
}

const Stars = observer(({ achievement }: { achievement: Achievement }) => (
  <span className="ach-stars" aria-label={t('ach.stars', { stars: achievement.stars, total: achievement.goals.length })}>
    {achievement.goals.map((_, index) => (
      <span key={index} className={index < achievement.stars ? 'on' : ''} aria-hidden="true">★</span>
    ))}
  </span>
));

const Row = observer(({ achievement, busy, onClaim }: { achievement: Achievement; busy: boolean; onClaim: (star: number) => void }) => {
  const format = compact();
  const next = achievement.goals.find(goal => achievement.amount < goal);
  const target = next ?? achievement.goals[achievement.goals.length - 1];
  const star = claimable(achievement);
  const shownPrize = star ? achievement.prizes[star - 1] : achievement.prizes[achievement.stars];
  return (
    <li className={'ach-row' + (star ? ' ready' : '') + (next === undefined ? ' done' : '')}>
      <div className="ach-head">
        <strong>{achievementName(achievement)}</strong>
        <Stars achievement={achievement} />
      </div>
      <div className="ach-bar" role="progressbar" aria-valuemin={0} aria-valuemax={target} aria-valuenow={Math.min(achievement.amount, target)}>
        <i style={{ width: `${Math.min(100, (100 * achievement.amount) / Math.max(1, target))}%` }} />
      </div>
      <div className="ach-foot">
        <span>{format.format(achievement.amount)} / {format.format(target)}</span>
        {/* The stars each prize is for, so the title reads as the last star's (owner, 22 December 2026). */}
        {achievement.title && <small className="ach-title-prize">
          <b className="ach-prize-stars">{'★'.repeat(achievement.goals.length)}</b> {t('ach.titlePrize')}: {titleText(achievement.title.id, achievement.monster)}
          {hasBonus(achievement.title) && <span className="ach-title-bonus"> ({titleBonusText(achievement.title)})</span>}
        </small>}
      </div>
      {(shownPrize || star > 0) && <div className="ach-claim">
        <small>{shownPrize && <b className="ach-prize-stars">{'★'.repeat(star || achievement.stars + 1)}</b>} {prizeText(shownPrize)}</small>
        {star > 0 && <button disabled={busy} onClick={() => onClaim(star)}>{t('hunt.claim')} {'★'.repeat(star)}</button>}
      </div>}
    </li>
  );
});

export const Achievements = observer(function Achievements({ achievements }: { achievements: ReturnType<typeof useAchievements> }) {
  const { board, error, busy, refusal, refresh, claim, wear } = achievements;
  const [section, setSection] = useState<Section>('progress');
  if (!board) {
    return <section className="achievements">
      {error ? <button onClick={() => void refresh()}>{t('vip.retry')}</button> : <p aria-busy="true">{t('common.loading')}</p>}
    </section>;
  }

  const bySection = (wanted: Section) => readyFirst(board.achievements.filter(a => sectionOf(a) === wanted));
  const huntingMaps = [...new Set(bySection('hunting').flatMap(a => a.map === null ? [] : [a.map]))];
  const earned = board.achievements.flatMap(a => a.title && a.stars === a.goals.length ? [{ ...a, title: a.title }] : []);
  const starsWon = board.achievements.reduce((sum, a) => sum + a.stars, 0);
  const starsAll = board.achievements.reduce((sum, a) => sum + a.goals.length, 0);
  const waiting = board.achievements.filter(a => claimable(a) > 0).length;
  return <section className="achievements" aria-label={t('ach.tab')}>
    {/* MekkaMU: where the character stands, at a glance (owner, 22 December 2026). */}
    <div className="ach-summary">
      <div><small>{t('ach.summaryStars')}</small><strong>★ {starsWon.toLocaleString(i18n.language)} <small>/ {starsAll.toLocaleString(i18n.language)}</small></strong></div>
      <div><small>{t('ach.section.titles')}</small><strong>{earned.length}</strong></div>
      <div className={waiting ? 'ready' : ''}><small>{t('ach.summaryReady')}</small><strong>{waiting}</strong></div>
      <div className="wide"><small>{t('ach.totalBonus')}</small><strong className="bonus">{earned.length ? titleBonusText(totalBonus(earned.map(a => a.title))) : t('ach.noBonus')}</strong></div>
    </div>
    <nav className="ach-sections">{SECTIONS.map(id => {
      const ready = id !== 'titles' && bySection(id).some(a => claimable(a) > 0);
      return <button key={id} aria-pressed={section === id} onClick={() => setSection(id)}>
        {t(('ach.section.' + id) as TextKey)}{ready && <b className="reward-badge">!</b>}
      </button>;
    })}</nav>
    {refusal && <p role="alert">{t(('ach.refusal.' + refusal) as TextKey)}</p>}
    {error && <p role="alert">{t('vip.failed')}</p>}
    {section === 'titles' ? <ul className="ach-titles">
      {earned.length === 0 && <li><small>{t('ach.noTitles')}</small></li>}
      {earned.length > 0 && <li className="ach-total"><div><strong>{t('ach.totalBonus')}</strong>
        <small>{titleBonusText(totalBonus(earned.map(a => a.title)))}</small></div></li>}
      {earned.map(a => {
        const worn = board.title === a.id;
        return <li key={a.id} className={worn ? 'worn' : ''}>
          <div><strong>{titleText(a.title.id, a.monster)}</strong>
            <small>{achievementName(a)} · {titleBonusText(a.title)}</small></div>
          <button disabled={busy} onClick={() => void wear(worn ? '' : a.id)}>{t(worn ? 'ach.unwear' : 'ach.wear')}</button>
        </li>;
      })}
    </ul> : section === 'hunting' ? <>
      {bySection('hunting').filter(a => a.monster === null && a.kind !== 'MapCollection').length > 0 && <ul className="ach-list">
        {bySection('hunting').filter(a => a.monster === null && a.kind !== 'MapCollection').map(a =>
          <Row key={a.id} achievement={a} busy={busy} onClaim={star => void claim(a.id, star)} />)}
      </ul>}
      {[...huntingMaps.filter(map => bySection('hunting').some(a => a.map === map && claimable(a) > 0)),
        ...huntingMaps.filter(map => !bySection('hunting').some(a => a.map === map && claimable(a) > 0))].map(map =>
        <details key={map} className="ach-map" open={bySection('hunting').some(a => a.map === map && claimable(a) > 0)}>
          <summary>{spotMapName(map, board.maps[map])}</summary>
          <ul className="ach-list">{bySection('hunting').filter(a => a.map === map)
            .sort((a, b) => Number(b.kind === 'MapCollection') - Number(a.kind === 'MapCollection')).map(a =>
            <Row key={a.id} achievement={a} busy={busy} onClaim={star => void claim(a.id, star)} />)}</ul>
        </details>)}
    </> : <ul className="ach-list">
      {bySection(section).map(a => <Row key={a.id} achievement={a} busy={busy} onClaim={star => void claim(a.id, star)} />)}
    </ul>}
    {board.title && <p className="ach-worn"><small>{t('ach.worn')}:</small> {(() => {
      const worn = board.achievements.find(a => a.id === board.title);
      return worn?.title ? titleText(worn.title.id, worn.monster) : '';
    })()}</p>}
  </section>;
});
