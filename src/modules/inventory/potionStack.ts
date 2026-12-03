import type { Item } from '@/ecs/world';

/** A stack move is sent to OpenMU, which owns the capacity, expiry check and remaining quantities. */
export function canStackInventoryItem(source: Item, target: Item): boolean {
  const { group, num } = source;
  if (group !== 14 || target.group !== group || num !== target.num || (source.lvl ?? 0) !== (target.lvl ?? 0)) return false;
  const quantity = target.durability ?? 0;
  if (num === 29) return quantity < 5;
  if (num === 21) return source.lvl === 3 && quantity < 255;
  const potion = (num >= 1 && num <= 8) || (num >= 35 && num <= 40) || num === 70 || num === 71 || num === 94 || num === 133;
  return potion && quantity < 255;
}
