/** Chinese text of `versions/shared/monsters`. */

import type en from './en';

export default {
  'item.monsterFallback': '怪物 {type}',
  'item.towerKeeper': '守塔人',
  'item.bicheiro': 'Bicheiro',
} satisfies Partial<Record<keyof typeof en, string>>;
