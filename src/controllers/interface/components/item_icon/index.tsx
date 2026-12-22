import { memo, useEffect, useRef, useState, type ReactNode } from 'react';
import { observer } from 'mobx-react-lite';
import type { Item } from '@/ecs/world';
import { itemIconKey, itemIconPackChain } from '@/controllers/assets/itemIconPack';
import { ITEM_ICON_FIT } from '@/controllers/interface/item_icons/itemIconFit';
import { liveItemIcon, liveItemIconKey, spinLiveItemIcon } from '@/controllers/interface/item_icons/liveItemIcon';
import { isPackedJewel, itemLevelLook, stackCount } from '@/controllers/item_rules';
import { JEWELS } from '@/core/jewels';

/**
 * `<img fetchpriority>` is not a React 18 prop (it arrives with React 19), so
 * it goes to the DOM as a plain lowercase attribute. High: an icon is what the
 * player is waiting on; the world's model / texture fetches are already high
 * and would otherwise starve it (see itemIconPack.ts).
 */
const IMG_PRIORITY = { fetchpriority: 'high' } as const;

/**
 * MekkaMU: measured zooms that read too large next to the other pets. The Dark Raven's
 * spread wings left a small opaque box, so the measured zoom pushed them past its squares.
 */
const MEKKA_ICON_FIT: Readonly<Record<string, readonly [number, number, number]>> = {
  '13_5': [2.2, 0.013, -0.063],
};

/**
 * MekkaMU: the zoom in an equipment slot, which is taller and wider than the item's squares. The
 * bag zoom filled the Dark Raven's whole hand slot there; this keeps it about the size of its
 * turning model.
 */
const MEKKA_EQUIPPED_ICON_FIT: Readonly<Record<string, readonly [number, number, number]>> = {
  '13_5': [1.4, 0.013, -0.063],
  // The Summoner's books (Samut, Neil, Lagle) filled the whole hand slot; about the size of the other weapons (owner).
  '5_21': [1.7, -0.025, -0.024],
  '5_22': [1.4, -0.025, -0.024],
  '5_23': [1.7, -0.025, -0.024],
};

/**
 * The pack renders every item at one world scale into a canvas sized by its
 * inventory footprint, so a small item covers a small part of its own PNG and
 * fitting that canvas to the square left a jewel a few pixels across. The
 * measured zoom (tools/itemIconFit.ts) blows the opaque box back up to the
 * square; the translate takes off the render's drift off centre first, since
 * the zoom is about the canvas centre and would scale that drift too.
 *
 * The zoom never overflows: it is capped by the canvas, and the canvas is
 * what `max-width/height: 100%` has already fitted into the box.
 */
function fitTransform(item: Item, equipped = false): string | undefined {
  const key = `${item.group}_${item.num}`;
  const levelKey = itemLevelLook(item.group, item.num, item.lvl) ? `${key}_${item.lvl}` : key;
  const fit = (equipped ? MEKKA_EQUIPPED_ICON_FIT[levelKey] : undefined) ?? MEKKA_ICON_FIT[levelKey] ?? ITEM_ICON_FIT[levelKey];
  if (!fit) return undefined;
  const [zoom, dx, dy] = fit;
  return `scale(${zoom}) translate(${dx * 100}%, ${dy * 100}%)`;
}

/** MekkaMU: the Billion Coin (14/170) wears the gold WCoin coin of the Mercado, with a B. */
const coinSvg = (x: number, y: number, r: number) =>
  `<g transform="translate(${x} ${y})"><circle r="${r}" fill="url(#g)" stroke="#f3d983" stroke-width="2"/>` +
  `<circle r="${r - 2.5}" fill="none" stroke="#ab782a" stroke-width="1.2"/>` +
  `<text y="${r * 0.36}" text-anchor="middle" font-family="Georgia,serif" font-weight="bold" font-size="${r * 1.15}" fill="#462b0b">B</text></g>`;
const coinPicture = (coins: string) =>
  'data:image/svg+xml,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><defs><radialGradient id="g" cx="35%" cy="25%" r="80%">' +
      '<stop offset="0" stop-color="#ffdf88"/><stop offset="1" stop-color="#8f5a16"/></radialGradient></defs>' +
      coins +
      '</svg>'
  );
const BILLION_COIN_PICTURES: Readonly<Record<string, string>> = {
  '14_170': coinPicture(coinSvg(32, 32, 26)),
};

/** The count over a drawn bundle, in the cream and dark rim the pack's 10/20/30 pictures have. */
const COUNT_STYLE = {
  position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', pointerEvents: 'none',
  color: '#f6e7bf', font: 'bold 15px/1 Georgia, serif',
  textShadow: '-1px -1px 0 #3a2410, 1px -1px 0 #3a2410, -1px 1px 0 #3a2410, 1px 1px 0 #3a2410, 0 0 3px #000',
} as const;

/**
 * MekkaMU: the pack has pictures only for 10, 20 and 30 of the original jewels. The bundles of 40
 * and 50, and every Billion Coin bundle, show the loose item with the count on top.
 */
const PackedCount = observer(function PackedCount({ item }: { item: Item }) {
  const jewel = JEWELS.find(j => j.packed === item.num);
  if (!jewel) return <span className="item-icon">{stackCount(item)}</span>;
  return (
    <span className="item-icon" style={{ position: 'relative', display: 'grid', placeItems: 'center' }}>
      <ItemIcon item={{ group: jewel.single[0], num: jewel.single[1] } as Item} />
      <b style={COUNT_STYLE}>{stackCount(item)}</b>
    </span>
  );
});

function drawsCount(item: Item): boolean {
  return isPackedJewel(item.group, item.num) && (item.num === 144 || (item.lvl ?? 0) >= 3);
}

/** The turning picture covers the item's squares, as the live still does. */
const SPIN_STYLE = { position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'contain' } as const;

/**
 * The item under the cursor turning on a canvas (`Select` in RenderObjectScreen,
 * ZzzInventory.cpp:8856-8859); the still picture shows until the first turned one is drawn.
 */
const Spin = observer(function Spin({ item, still }: { item: Item; still: ReactNode }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);
  const look = liveItemIconKey(item);
  useEffect(() => {
    const target = canvas.current;
    if (!target) return undefined;
    const stop = spinLiveItemIcon(item, target, () => setReady(true));
    return () => {
      stop?.();
      setReady(false);
    };
    // The look is what the picture depends on; the item object may be rebuilt by a refresh.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [look]);
  return (
    <>
      {!ready && still}
      <canvas ref={canvas} className="item-icon" style={SPIN_STYLE} />
    </>
  );
});

/**
 * An item's icon from the pre-rendered pack (itemIconPack.ts), or drawn from its model when the
 * pack has no file for it (`item_icons/liveItemIcon.ts`; already framed, so no fit). `spin`: the
 * item is under the cursor, so its model turns over the still picture.
 *
 * An observer leaf taking the item itself: only the fields the file name
 * depends on (`itemIconKey`) are read here, so a durability tick or an
 * option change on one item re-renders nothing - the grid above passes the
 * same `item` reference and this memo skips. (The old `{...item}` spread
 * subscribed the whole grid to all fourteen fields of every item.)
 */
export const ItemIcon = memo(
  observer(function ItemIcon({ item, spin = false, equipped = false }: { item: Item; spin?: boolean; equipped?: boolean }) {
    const key = itemIconKey(item);
    /** Which URL of the pack chain is showing; past the end = no file at all. */
    const [fallbackStep, setFallbackStep] = useState(0);
    useEffect(() => {
      setFallbackStep(0);
    }, [key]);
    const coin = BILLION_COIN_PICTURES[`${item.group}_${item.num}`];
    if (coin) return <img src={coin} className="item-icon" alt="" draggable={false} />;
    if (drawsCount(item)) return <PackedCount item={item} />;
    const chain = itemIconPackChain(item);
    const still = stillIcon(item, chain, fallbackStep, setFallbackStep, equipped);
    if (isPackedJewel(item.group, item.num)) return still;
    return spin ? <Spin item={item} still={still} /> : still;
  })
);

/** The still picture: the pack's file, else the live one drawn from the model, else an empty square. */
function stillIcon(
  item: Item,
  chain: readonly string[],
  fallbackStep: number,
  setFallbackStep: (next: (step: number) => number) => void,
  equipped: boolean
): ReactNode {
  if (fallbackStep >= chain.length) {
    if (isPackedJewel(item.group, item.num)) return <span className="item-icon">{stackCount(item)}</span>;
    // No pack file: the original draws every icon from the model, so draw this one.
    const live = liveItemIcon(item);
    if (live) {
      return <img src={live} className="item-icon" alt="" draggable={false} decoding="async" />;
    }
    return (
      <div
        className="item-icon item-icon-missing"
        title={`item ${item.group}/${item.num}`}
      />
    );
  }

  return (
    <img
      src={chain[fallbackStep]}
      className="item-icon"
      style={{ transform: fitTransform(item, equipped) }}
      alt={isPackedJewel(item.group, item.num) ? String(stackCount(item)) : ''}
      draggable={false}
      decoding="async"
      {...IMG_PRIORITY}
      onError={() => setFallbackStep(step => step + 1)}
    />
  );
}
