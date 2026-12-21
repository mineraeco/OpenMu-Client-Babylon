/** uk text of `versions/shared/monsters`. */

import type en from './en';

export default {
  'item.monsterFallback': 'Монстр {type}',
  'item.towerKeeper': 'Вартовий вежі',
  'item.bicheiro': 'Bicheiro',
  'item.bankEmissary': "Посланець Банківського клану",
} satisfies Partial<Record<keyof typeof en, string>>;
