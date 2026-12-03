import type { BaseClass } from '@/core/types';
import { classCanUse, classOf, itemDef } from '@/controllers/item_rules';
import { itemExcellentKeys } from '@/controllers/interface';
import type { Listing } from './mockListings';

export type EquipmentFilters = {
  characterClass: number | null;
  classFamilies: BaseClass[];
  level: number | null;
  excellent: string[];
  minPrice: string;
  maxPrice: string;
};

export const emptyEquipmentFilters: EquipmentFilters = {
  characterClass: null, classFamilies: [], level: null, excellent: [], minPrice: '', maxPrice: '',
};

export function matchesEquipmentFilters(listing: Listing, filters: EquipmentFilters): boolean {
  const { item, price, negotiate } = listing;
  if (filters.level !== null && (item.lvl ?? 0) !== filters.level) return false;
  if (filters.minPrice && (negotiate || price < Number(filters.minPrice))) return false;
  if (filters.maxPrice && (negotiate || price > Number(filters.maxPrice))) return false;
  if (filters.characterClass === null && !filters.classFamilies.length && !filters.excellent.length) return true;
  const def = itemDef(item.group, item.num);
  if (!def) return false;
  // Slotless items without class requirements are general goods. Skill scrolls can still require a class.
  const hasClassRequirement = def.slot >= 0 || def.classes.some(value => value > 0);
  if (hasClassRequirement && filters.characterClass !== null) {
    const { base, step } = classOf(filters.characterClass);
    if (!classCanUse(def, { baseClass: base, stepClass: step })) return false;
  }
  if (hasClassRequirement && filters.classFamilies.length) {
    // A Season 6 master class can wear every item allowed at an earlier step of its family.
    if (!filters.classFamilies.some(baseClass => classCanUse(def, { baseClass, stepClass: 3 }))) return false;
  }
  if (!filters.excellent.length) return true;
  const options = itemExcellentKeys(item, def);
  return filters.excellent.every(key => options.some(option => option === key));
}
