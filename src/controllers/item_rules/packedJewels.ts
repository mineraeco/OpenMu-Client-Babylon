/** The packed jewels, `ITEM_PACKED_*` (_enum.h:2635-2636, :2697-2704): group 12, 30-31 and 136-143. */
const PACKED: ReadonlySet<number> = new Set([30, 31, 136, 137, 138, 139, 140, 141, 142, 143, 144]); // MekkaMU: 144, the Billion Coin

/** The potions `RenderNumberOfItem` counts (NewUIInventoryCtrl.cpp:1543-1578), as [first, last] of group 14. */
const STACKING_POTIONS: readonly (readonly [number, number])[] = [
  [0, 8], [46, 50], [35, 40], [70, 71], [94, 94], [78, 82], [85, 90], [133, 133],
];

export function isPackedJewel(group: number, num: number): boolean {
  return group === 12 && PACKED.has(num);
}

/**
 * MekkaMU: the pieces that are counted out of five - the Symbol of Kundun, the Suspicious Scrap of
 * Paper and the Sign of Dimensions - show their count as "n/5".
 */
export function isFiveCountPiece(group: number, num: number): boolean {
  return group === 14 && (num === 29 || num === 101 || num === 110);
}

/** The number drawn on a square: a packed jewel's `(Level + 1) * 10` loose jewels (`CalcCompiledCount`), a potion's pieces; 1 or less draws none. */
export function stackCount(item: { group: number; num: number; lvl?: number; durability?: number }): number {
  if (isPackedJewel(item.group, item.num)) return ((item.lvl ?? 0) + 1) * 10;
  if (item.group !== 14) return 0;
  // MekkaMU: the talismans of Luck and of Chaos Assembly stack to 10 (owner, 22 December 2026).
  if (item.num === 29 || item.num === 53 || item.num === 96 || (item.num === 21 && item.lvl === 3) || isFiveCountPiece(item.group, item.num)) return item.durability ?? 0;
  for (const [first, last] of STACKING_POTIONS) {
    if (item.num >= first && item.num <= last) return item.durability ?? 0;
  }
  return 0;
}
