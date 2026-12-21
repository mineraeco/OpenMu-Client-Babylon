/** Russian text of `versions/shared/monsters`. */

import type en from './en';

export default {
  'item.monsterFallback': 'Монстр {type}',
  'item.towerKeeper': 'Хранитель башни',
  'item.bicheiro': 'Bicheiro',
  'item.bankEmissary': "Посланник Банковского клана",
} satisfies Partial<Record<keyof typeof en, string>>;
