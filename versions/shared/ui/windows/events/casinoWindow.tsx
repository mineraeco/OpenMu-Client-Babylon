import { observer } from 'mobx-react-lite';
import { useMemo, useRef, useState } from 'react';
import { i18n, t } from '@/i18n';
import { events } from '@/modules/events';
import { casinoState, spinCasino } from '@/modules/events/casino';
import { itemDisplayName } from '@/controllers/interface/itemTooltip';
import { ItemIcon } from '@/controllers/interface/components/item_icon';
import { isPackedJewel } from '@/controllers/item_rules';
import type { CasinoPrize, CasinoPrizeLine } from '@/modules/hero/hunting';
import { getClassName } from '@/modules/hero/characterStats';
import type { CharacterClassNumber } from '@/core/types';
import { NpcPanel } from '../_shared/npcPanel';

/** MekkaMU: Moss's casino in Elbeland (`src/modules/events/casino.ts`): a wheel of the prizes and the table, folded. */

/** The talismans by their full English names, as players know them (TCL, TCA). */
const NAMES: Record<string, string> = { '14/53': 'Talisman of Luck', '14/96': 'Talisman of Chaos Assembly' };
/** The pictures of the prizes which are no single item: a Bless for the jewel, armor for the Excellent items. */
const PICTURES: Partial<Record<CasinoPrizeLine['kind'], { group: number; number: number }>> = {
  Jewel: { group: 14, number: 13 },
  WeakExcellent: { group: 8, number: 0 },
  EndgameExcellent: { group: 0, number: 19 },
  Bundle: { group: 12, number: 30 },
  SocketExcellent: { group: 0, number: 19 },
};
const TILE = 76;
const TILES = 40;
const LANDING = 34;
const SPIN_MS = 3200;
/** A batch rolls a short wheel; the server shows its prizes after 1.4 s. */
const BATCH_SPIN_MS = 1300;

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
    case 'Bundle': return t('event.casinoBundle');
    case 'SocketExcellent': return t('event.casinoSocket');
    default: return itemName(line.group, line.number, line.level);
  }
}

/** What a spin gave. */
function prizeName(prize: CasinoPrize): string {
  if (prize.kind === 'WCoin') return `${prize.amount} WCoin`;
  const name = itemName(prize.group, prize.number, prize.level);
  const extras = [prize.luck ? 'Luck' : '', prize.sockets ? `${prize.sockets} sockets` : ''].filter(Boolean).join(', ');
  const full = prize.excellent > 0 ? `${t('event.casinoExcellent', { count: prize.excellent })} ${name}` : name;
  return extras ? `${full} (${extras})` : full;
}

/** The prizes of a batch, each name once with how many times it came, the WCoin added up. */
function summary(prizes: CasinoPrize[]): [string, number][] {
  const counts = new Map<string, number>();
  let wcoin = 0;
  for (const prize of prizes) {
    if (prize.kind === 'WCoin') wcoin += prize.amount;
    else counts.set(prizeName(prize), (counts.get(prizeName(prize)) ?? 0) + 1);
  }
  const lines = [...counts.entries()].sort((a, b) => b[1] - a[1]);
  return wcoin > 0 ? [[`${wcoin.toLocaleString(i18n.language)} WCoin`, 1], ...lines] : lines;
}

function chance(value: number): string {
  return `${value.toLocaleString(i18n.language, { maximumFractionDigits: value < 0.1 ? 2 : value < 1 ? 1 : 0 })}%`;
}

/** The colour of a prize by how rare it is. */
function rarity(line: CasinoPrizeLine): string {
  return line.chance < 1 ? 'legendary' : line.chance < 5 ? 'rare' : 'common';
}

type Tile = { line: CasinoPrizeLine; prize?: CasinoPrize };

/** A tile of the wheel: the item's picture or the WCoin, with a short name. */
const TileView = observer(function TileView({ tile }: { tile: Tile }) {
  const { line, prize } = tile;
  const stand = PICTURES[line.kind];
  const own = line.group > 0 || line.number > 0;
  const picture = prize && prize.kind !== 'WCoin'
    ? { group: prize.group, number: prize.number, level: prize.level }
    : line.kind === 'Item' || (own && line.kind !== 'Jewel' && line.kind !== 'WCoin') ? { group: line.group, number: line.number, level: line.level }
      : stand && { ...stand, level: 0 };
  return <div className={`casino-tile ${rarity(line)}`}>
    {picture ? <ItemIcon item={{ group: picture.group, num: picture.number, lvl: picture.level }} /> : <strong>{line.amount}</strong>}
    <span>{line.kind === 'WCoin' ? 'WCoin' : lineName(line)}</span>
  </div>;
});

/** The table line the prize came from. */
function lineOf(lines: CasinoPrizeLine[], prize: CasinoPrize): CasinoPrizeLine {
  return lines.find(line => line.kind === prize.kind && (line.kind !== 'Item' || (line.group === prize.group && line.number === prize.number)))
    ?? lines[0];
}

/** Tiles drawn by the chances, so the wheel shows mostly what mostly comes out. */
function randomTiles(lines: CasinoPrizeLine[], count: number): Tile[] {
  const total = lines.reduce((sum, line) => sum + line.chance, 0);
  return Array.from({ length: count }, (_, index) => {
    // Every few tiles a rare one, so the wheel shows what can come out.
    if (index % 5 === 3) return { line: lines[lines.length - 1 - (index % lines.length)] ?? lines[0] };
    let roll = Math.random() * total;
    return { line: lines.find(line => (roll -= line.chance) < 0) ?? lines[0] };
  });
}

export const CasinoCard = observer(() => {
  const casino = casinoState();
  const [tiles, setTiles] = useState<Tile[] | null>(null);
  const [offset, setOffset] = useState(0);
  /** How long the wheel rolls now, in ms; 0 when it stands. */
  const [rolling, setRolling] = useState(0);
  // The balance before the spin, until the wheel stops: the coins move when the prize shows.
  const [shownWcoin, setShownWcoin] = useState<number | null>(null);
  const reel = useRef<HTMLDivElement>(null);
  const prizes = casino?.table.prizes;
  const idle = useMemo(() => (prizes ? randomTiles(prizes, 8) : []), [prizes]);
  if (!casino) return null;
  const { table, spinning, last, message } = casino;
  const shown = tiles ?? idle;

  const spin = async (count: number) => {
    const before = table.wcoin;
    const prizes = await spinCasino(count);
    if (!prizes?.length) return;
    // The wheel lands on the rarest prize of the spins.
    const rarest = prizes.reduce((best, prize) => (lineOf(table.prizes, prize).chance < lineOf(table.prizes, best).chance ? prize : best));
    const next = randomTiles(table.prizes, TILES);
    next[LANDING] = { line: lineOf(table.prizes, rarest), prize: rarest };
    const width = reel.current?.clientWidth ?? TILE * 4;
    // Lands with the won tile under the marker, a little off its centre.
    const target = LANDING * TILE - width / 2 + TILE / 2 + (Math.random() - 0.5) * TILE * 0.6;
    const duration = count > 1 ? BATCH_SPIN_MS : SPIN_MS;
    setRolling(duration);
    setShownWcoin(before - table.cost * prizes.length);
    setOffset(0);
    setTiles(next);
    requestAnimationFrame(() => requestAnimationFrame(() => setOffset(target)));
    window.setTimeout(() => {
      setRolling(0);
      setShownWcoin(null);
    }, duration + 100);
  };

  const busy = spinning || rolling > 0;
  return <NpcPanel id="moss-casino" width={380} height={470} title={t('event.casinoTitle')} onClose={() => events.closeAll()}>
    <p>{t('event.casinoRules', { cost: table.cost })}</p>
    {table.characterClass !== undefined && <p className="npc-meta">{t('event.casinoClass', { class: getClassName(table.characterClass as CharacterClassNumber) })}</p>}
    <p className="npc-meta">{t('event.casinoBalance', { wcoin: (shownWcoin ?? table.wcoin).toLocaleString(i18n.language) })}</p>
    <div className="casino-wheel" ref={reel}>
      <div className="casino-strip" style={{
        transform: `translateX(${-offset}px)`,
        transition: rolling > 0 && offset > 0 ? `transform ${rolling}ms cubic-bezier(.12,.7,.2,1)` : 'none',
      }}>
        {shown.map((tile, index) => <TileView key={index} tile={tile} />)}
      </div>
      <i className="casino-marker" aria-hidden="true" />
    </div>
    <div className="casino-result" role="status">
      {busy ? t('event.casinoSpinning') : <>
        {last && last.length === 1 && <div>{t('event.casinoWon', { prize: prizeName(last[0]) })}</div>}
        {last && last.length > 1 && <>
          <div>{t('event.casinoWonMany', { count: last.length })}</div>
          <ul className="casino-won">
            {summary(last).map(([name, times]) => <li key={name}>{name}{times > 1 ? ` ×${times}` : ''}</li>)}
          </ul>
        </>}
        {message && <div className="casino-message">{message}</div>}
      </>}
    </div>
    <div className="casino-spins">
      {(table.batches ?? [1]).map(count => <button key={count} type="button"
        disabled={busy || table.wcoin < table.cost} onClick={() => void spin(count)}>
        {t('event.casinoSpin', { count, cost: (count * table.cost).toLocaleString(i18n.language) })}
      </button>)}
    </div>
    <details className="casino-chances">
      <summary>{t('event.casinoPrizes')}</summary>
      <ul className="casino-table">
        {table.prizes.map((line, index) => <li key={index} className={rarity(line)}>
          <span>{lineName(line)}</span><b>{chance(line.chance)}</b>
        </li>)}
      </ul>
    </details>
  </NpcPanel>;
});
