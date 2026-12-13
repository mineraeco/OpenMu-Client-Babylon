/** el text of `versions/shared/monsters`. */

import type en from './en';

export default {
  'item.monsterFallback': 'Τέρας {type}',
  'item.towerKeeper': 'Φύλακας του Πύργου',
} satisfies Partial<Record<keyof typeof en, string>>;
