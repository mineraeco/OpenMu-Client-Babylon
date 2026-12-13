/** Russian text of `versions/shared/monsters`. */

import type en from './en';

export default {
  'item.monsterFallback': 'Монстр {type}',
  'item.towerKeeper': 'Хранитель башни',
} satisfies Partial<Record<keyof typeof en, string>>;
