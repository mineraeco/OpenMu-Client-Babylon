import { observer } from 'mobx-react-lite';
import { i18n, t } from '@/i18n';
import { events } from '@/modules/events';
import { casinoState, spinCasino } from '@/modules/events/casino';
import { itemDisplayName } from '@/controllers/interface/itemTooltip';
import { isPackedJewel } from '@/controllers/item_rules';
import type { CasinoPrize, CasinoPrizeLine } from '@/modules/hero/hunting';
import { NpcPanel } from '../_shared/npcPanel';

/** MekkaMU: Moss's casino in Elbeland (`src/modules/events/casino.ts`). */

/** The talismans by their full English names, as players know them (TCL, TCA). */
const NAMES: Record<string, string> = { '14/53': 'Talisman of Luck', '14/96': 'Talisman of Chaos Assembly' };

function itemName(group: number, number: number, level: number): string {
  const known = NAMES[`${group}/${number}`];
  if (known) return known;
  // A packed jewel's level is how many it holds: shown as the count, not as +N.
  if (isPackedJewel(group, number)) return `${itemDisplayName({ group, num: number, lvl: 0 })} ×${(level + 1) * 10}`;
  return itemDisplayName({ group, num: number, lvl: level });
}

/** A line of the table. */
function lineName(line: CasinoPrizeLine): string {
  switch (line.kind) {
    case 'WCoin': return `${line.amount} WCoin`;
    case 'Jewel': return t('event.casinoJewel');
    case 'WeakExcellent': return t('event.casinoWeak');
    case 'EndgameExcellent': return t('event.casinoEndgame');
    default: return itemName(line.group, line.number, line.level);
  }
}

/** What a spin gave. */
function prizeName(prize: CasinoPrize): string {
  if (prize.kind === 'WCoin') return `${prize.amount} WCoin`;
  const name = itemName(prize.group, prize.number, prize.level);
  return prize.excellent > 0 ? `${t('event.casinoExcellent', { count: prize.excellent })} ${name}` : name;
}

function chance(value: number): string {
  return `${value.toLocaleString(i18n.language, { maximumFractionDigits: value < 1 ? 1 : 0 })}%`;
}

export const CasinoCard = observer(() => {
  const casino = casinoState();
  if (!casino) return null;
  const { table, spinning, last, message } = casino;
  const rare = (line: CasinoPrizeLine) => line.chance < 1;
  return <NpcPanel id="moss-casino" width={360} height={470} title={t('event.casinoTitle')} onClose={() => events.closeAll()}>
    <p>{t('event.casinoRules', { cost: table.cost })}</p>
    <p className="npc-meta">{t('event.casinoBalance', { wcoin: table.wcoin.toLocaleString(i18n.language) })}</p>
    <ul className="casino-table" aria-label={t('event.casinoPrizes')}>
      {table.prizes.map((line, index) => <li key={index} className={rare(line) ? 'is-rare' : undefined}>
        <span>{lineName(line)}</span><b>{chance(line.chance)}</b>
      </li>)}
    </ul>
    <div className={spinning ? 'casino-result is-spinning' : 'casino-result'} role="status">
      {spinning ? t('event.casinoSpinning') : message ?? (last ? t('event.casinoWon', { prize: prizeName(last) }) : '')}
    </div>
    <button type="button" disabled={spinning || table.wcoin < table.cost} onClick={() => void spinCasino()}>
      {t('event.casinoSpin', { cost: table.cost })}
    </button>
  </NpcPanel>;
});
