import { InventoryConstants } from '@/core/inventoryConstants';
import { ItemsDatabase, itemBaseName } from '@versions/shared/items/itemsDatabase';
import { JEWELS } from '@/core/jewels';
import {
  isArmorPart,
  isJewel,
  isPendant,
  isRing,
  isShield,
  isWeapon,
  isWing,
  itemDef,
} from '@/controllers/item_rules';
import type { Item } from '../../ecs/world';

/**
 * The packing behind the inventory's auto-arrange (`inventorySort.ts`):
 * where every item would sit if the grid were laid out from scratch.
 *
 * Kept apart from the run itself because this half is pure - a list of
 * occupied squares in, a slot per item out - so it can be reasoned about
 * (and tested) without a store, a socket or a server.
 */

export type Square = { slot: number; item: Item; w: number; h: number };

/** Grid footprint of an item, from its Item.txt row. */
export function itemSquares(item: Item): { w: number; h: number } {
  const config = ItemsDatabase.getItem(item.group, item.num);
  return { w: config?.X ?? 1, h: config?.Y ?? 1 };
}

/** `ITEM_GROUP_POTION`: the stacks that grow and shrink as you play. */
const POTION_GROUP = 14;

/** Kinds in the order they are packed: what a player looks for, first. */
function itemCategory(item: Item): number {
  // MekkaMU: a packed jewel is a jewel too, so the packs sit with the loose ones; and the jewels of group 14 (Bless,
  // Soul, Life...) are jewels before they are potions (owner, 22 December 2026).
  if (item.group === 12 && JEWELS.some(j => j.packed === item.num)) return 0;
  const def = itemDef(item.group, item.num);
  if (def && isJewel(def)) return 0;
  if (item.group === POTION_GROUP) return 5;
  if (!def) return 6;
  if (isWeapon(def) || isShield(def)) return 1;
  if (isWing(def)) return 2;
  if (isArmorPart(def)) return 3;
  if (isRing(def) || isPendant(def)) return 4;
  return 6;
}

/**
 * MekkaMU: the name an item is arranged by. A packed jewel goes by its loose jewel's name, so the packs and the loose
 * ones of a jewel sit together.
 */
function arrangeName(item: Item): string {
  const jewel = item.group === 12 ? JEWELS.find(j => j.packed === item.num) : undefined;
  const [group, num] = jewel ? jewel.single : [item.group, item.num];
  return itemBaseName(group, num);
}

/**
 * Inside a kind, by name (owner, 22 December 2026): the arrange looked random and the Bless ended apart. Then the
 * higher level first, and big items first, so first-fit leaves fewer holes.
 */
function compareSquares(a: Square, b: Square): number {
  const ai = a.item;
  const bi = b.item;
  return (
    itemCategory(ai) - itemCategory(bi) ||
    arrangeName(ai).localeCompare(arrangeName(bi), undefined, { sensitivity: 'base' }) ||
    (bi.group === 12 ? 1 : 0) - (ai.group === 12 ? 1 : 0) ||
    b.h - a.h ||
    b.w - a.w ||
    ai.group - bi.group ||
    ai.num - bi.num ||
    (bi.lvl ?? 0) - (ai.lvl ?? 0) ||
    a.slot - b.slot
  );
}

export function stampSquares(
  used: Uint8Array,
  columns: number,
  rows: number,
  square: number,
  w: number,
  h: number
): void {
  const column = square % columns;
  const row = (square - column) / columns;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (column + x < columns && row + y < rows) {
        used[(row + y) * columns + column + x] = 1;
      }
    }
  }
}

/** Items in an inventory cannot span two separately unlocked pages. */
export function fitsInventoryPage(row: number, height: number): boolean {
  const { InventoryRows, RowsOfOneExtension } = InventoryConstants;
  return row < InventoryRows
    ? row + height <= InventoryRows
    : (row - InventoryRows) % RowsOfOneExtension + height <= RowsOfOneExtension;
}

export function squareFits(
  used: Uint8Array,
  columns: number,
  rows: number,
  square: number,
  w: number,
  h: number,
  pagedInventory = false
): boolean {
  if (square < 0) return false;
  const column = square % columns;
  const row = (square - column) / columns;
  if (pagedInventory && !fitsInventoryPage(row, h)) return false;
  if (column + w > columns || row + h > rows) return false;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (used[(row + y) * columns + column + x]) return false;
    }
  }
  return true;
}

/** Where every item wants to end up: first-fit, in `compareSquares` order. */
export function planLayout(
  squares: readonly Square[],
  columns: number,
  rows: number,
  first: number,
  pagedInventory = false
): Map<number, number> {
  const used = new Uint8Array(columns * rows);
  const targets = new Map<number, number>();

  for (const entry of [...squares].sort(compareSquares)) {
    for (let square = 0; square < columns * rows; square++) {
      if (!squareFits(used, columns, rows, square, entry.w, entry.h, pagedInventory)) continue;
      stampSquares(used, columns, rows, square, entry.w, entry.h);
      targets.set(entry.slot, first + square);
      break;
    }
  }

  return targets;
}
