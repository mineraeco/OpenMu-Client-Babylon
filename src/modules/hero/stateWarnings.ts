import { reaction } from 'mobx';
import { t } from '../../i18n';
import { Hero } from './state';
import { GameOptions } from '@/controllers/settings';
import { Notices } from '../chat/notices';
import { InventoryConstants } from '@/core/inventoryConstants';
import { Capacity } from '../inventory/capacity';
import { itemSquares, squareFits, stampSquares } from '../inventory/inventoryLayout';
import { calcMaxDurability, itemDef } from '@/controllers/item_rules';
import { countHotkeyItems, UNBOUND_HOTKEY } from '../inventory/itemHotkeys';
import type { Item } from '../../ecs/world';

/**
 * The four things a player finds out too late: gear about to break, a full
 * grid, the last potion drunk, a buff running out.
 *
 * All four are already in the store - this only watches them and puts a
 * line on the notice banner the server messages use, once per crossing, so
 * a hovering value cannot spam. Behind `GameOptions.stateWarnings`.
 */

/** Durability crossings that are worth a line, high to low. */
const DURABILITY_STEPS = [30, 10] as const;

const GRID_COLUMNS = InventoryConstants.RowSize;
const GRID_FIRST = InventoryConstants.LastEquippableItemSlotIndex + 1;

const WORN_SLOTS = Array.from(
  { length: InventoryConstants.LastEquippableItemSlotIndex + 1 },
  (_, slot) => slot
);

function durabilityPercent(item: Item): number | null {
  const def = itemDef(item.group, item.num);
  if (!def) return null;

  const max = calcMaxDurability(
    def,
    item.lvl ?? 0,
    item.isExcellent === true,
    item.isAncient === true
  );
  if (max <= 0) return null;

  return Math.round(((item.durability ?? max) / max) * 100);
}

/** Whether a 1x1 item would still find a square in the bag, its unlocked extensions included. */
function gridHasRoom(items: (Item | null)[], rows: number): boolean {
  const used = new Uint8Array(GRID_COLUMNS * rows);

  for (let square = 0; square < GRID_COLUMNS * rows; square++) {
    const item = items[GRID_FIRST + square];
    if (!item) continue;
    const { w, h } = itemSquares(item);
    stampSquares(used, GRID_COLUMNS, rows, square, w, h);
  }

  for (let square = 0; square < GRID_COLUMNS * rows; square++) {
    if (squareFits(used, GRID_COLUMNS, rows, square, 1, 1)) return true;
  }

  return false;
}

/**
 * The healing potions in the grid, apple to large, summed: what an unbound Q slot counts
 * (`FindHealingItemIndex`, NewUIMyInventory.cpp:1872). The original has no such warning.
 */
const healingPotions = (items: (Item | null)[]) => countHotkeyItems(items, 0, UNBOUND_HOTKEY);

function warn(text: string): void {
  Notices.create(text);
}

export function watchStateWarnings(): void {
  /** Worn slot -> the lowest step already warned about. */
  const warnedDurability = new Map<number, number>();
  let warnedFull = false;
  let warnedPotions = false;

  reaction(
    () =>
      WORN_SLOTS.map(slot => {
        const item = Hero.items[slot];
        return item ? durabilityPercent(item) : null;
      }),
    percents => {
      if (!GameOptions.stateWarnings) return;

      percents.forEach((percent, slot) => {
        if (percent === null) {
          warnedDurability.delete(slot);
          return;
        }

        const step = DURABILITY_STEPS.find(limit => percent <= limit);
        if (step === undefined) {
          // Repaired back above every step: the warnings re-arm.
          warnedDurability.delete(slot);
          return;
        }

        if (warnedDurability.get(slot) === step) return;
        warnedDurability.set(slot, step);
        warn(t('warn.durability', { percent }));
      });
    },
    { equals: (a, b) => a.length === b.length && a.every((v, i) => v === b[i]) }
  );

  reaction(
    () => gridHasRoom(Hero.items, Capacity.bagRows),
    room => {
      if (room) {
        warnedFull = false;
        return;
      }
      if (!GameOptions.stateWarnings || warnedFull) return;
      warnedFull = true;
      warn(t('warn.inventoryFull'));
    }
  );

  reaction(
    () => healingPotions(Hero.items),
    left => {
      if (left > 0) {
        warnedPotions = false;
        return;
      }
      if (!GameOptions.stateWarnings || warnedPotions) return;
      warnedPotions = true;
      warn(t('warn.noPotions'));
    }
  );

  // Buffs no longer warn before they end: the bar shows each one's time (MekkaMU asked for no such notice).
}
