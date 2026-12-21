import { observer } from 'mobx-react-lite';
import { t } from '@/i18n';
import { events } from '@/modules/events';
import { EVENT_TEXT } from '@/modules/events/recipes';
import { enterTower, towerBanner, towerClock, towerEntrance } from '@/modules/events/tower';
import { itemDisplayName } from '@/controllers/interface/itemTooltip';
import { isPackedJewel } from '@/controllers/item_rules';
import type { TowerEntrance, TowerItem, TowerRoom, TowerVisit } from '@/modules/hero/hunting';
import { NpcPanel } from '../_shared/npcPanel';

/** MekkaMU: the Tower Keeper's window and the clock shown inside the infinite tower (`src/modules/events/tower.ts`). */

/** An item of a prize; the packed jewels say how many they hold. */
function itemLine({ group, number, level }: TowerItem): string {
  // A packed jewel's level is how many it holds: shown as the count, not as +N.
  if (isPackedJewel(group, number)) return `${itemDisplayName({ group, num: number, lvl: 0 })} ×${(level + 1) * 10}`;
  return itemDisplayName({ group, num: number, lvl: level });
}

function rewardLine(reward: NonNullable<TowerVisit['reward']>): string {
  const prizes = [...(reward.wCoin > 0 ? [`${reward.wCoin} WCoin`] : []), ...reward.items.map(itemLine)];
  return prizes.length > 0 ? `+ ${prizes.join(' · ')}` : t('event.towerPaid');
}

/** One tower in the keeper's window: the floor big, its monsters, the prize of the first win and the button to enter. */
const TowerEntry = observer(({ tower, party }: { tower: TowerEntrance; party: boolean }) => {
  const prizes = [...(tower.wcoin > 0 ? [t(tower.boss ? 'event.towerBossPrize' : 'event.towerPrize', { wcoin: tower.wcoin })] : []), ...tower.items.map(itemLine)];
  return <section className={`tower-entry${tower.boss ? ' is-boss' : ''}`}>
    <header>{t(party ? 'event.towerGroup' : 'event.towerSolo')}</header>
    <strong className="tower-entry-floor">{t('event.towerFloor', { floor: tower.floor })}</strong>
    <p className="tower-entry-foes">{tower.boss ? t('event.towerBoss', { level: tower.level }) : t('event.towerLevel', { count: tower.monsters, level: tower.level })}</p>
    {prizes.length > 0 && <p className="tower-entry-prize">{prizes.join(' · ')}</p>}
    {tower.paid && <p className="tower-entry-note">{t('event.towerPaid')}</p>}
    {party && <p className="tower-entry-note">{t('event.towerGroupRules')}</p>}
    <button type="button" className="tower-entry-go" onClick={() => void enterTower(party)}>{EVENT_TEXT.enter}</button>
  </section>;
});

export const TowerCard = observer(() => {
  const tower = towerEntrance();
  if (!tower) return null;
  return <NpcPanel id="tower-enter" width={tower.party ? 560 : 320} height={tower.party ? 345 : 340} title={t('event.towerTitle')} onClose={() => events.closeAll()}>
    <p className="tower-rules">{t('event.towerRules', { minutes: Math.round(tower.seconds / 60) })}</p>
    <div className={`tower-entries${tower.party ? ' is-two' : ''}`}>
      <TowerEntry tower={tower} party={false} />
      {tower.party && <TowerEntry tower={tower.party} party />}
    </div>
  </NpcPanel>;
});

/** The cleared floor and its prize, big in the middle of the screen. */
export const TowerBanner = observer(() => {
  const banner = towerBanner();
  if (!banner) return null;
  return <div className="tower-banner" role="status">
    <strong>{t('event.towerFloor', { floor: banner.floor })}</strong>
    <span>{t('event.towerCleared')}</span>
    {banner.reward && <em>{rewardLine(banner.reward)}</em>}
  </div>;
});

function clock(seconds: number): string {
  return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
}

const ROOM_TEXT: Record<TowerRoom, () => string> = {
  hall: () => t('event.towerRoomHall'),
  swamp: () => t('event.towerRoomSwamp'),
  maze: () => t('event.towerRoomMaze'),
  traps: () => t('event.towerRoomTraps'),
  cross: () => t('event.towerRoomCross'),
  swampTraps: () => t('event.towerRoomSwampTraps'),
};

export const TowerClock = observer(() => {
  const tower = towerClock();
  if (!tower) return null;
  const { visit, seconds } = tower;
  const text = {
    entrance: t('event.towerWalk'),
    fight: t('event.igMonsters', { count: visit.remaining }),
    cleared: t('event.towerCleared'),
    lost: t('event.towerLost', { floor: visit.floor }),
  }[visit.phase];
  return <aside className="kanturu-phase-clock tower-clock" aria-label={t('event.towerTitle')}>
    <header>
      <strong>{t('event.towerFloor', { floor: visit.floor })}{visit.room && ROOM_TEXT[visit.room] && ` · ${ROOM_TEXT[visit.room]()}`}</strong>
      {visit.phase === 'fight' && <time>{clock(seconds)}</time>}
    </header>
    <div>{text}</div>
    {visit.phase === 'cleared' && visit.reward && <div className="tower-clock-reward">{rewardLine(visit.reward)}</div>}
    {visit.phase === 'fight' && <small>{visit.boss ? t('event.towerBoss', { level: visit.level }) : `${t('common.level')} ${visit.level}`}</small>}
    {visit.party && <small>{t('event.towerGroup')} · {visit.members ?? 1}</small>}
  </aside>;
});
