/** cs text of `versions/shared/monsters`. */

import type en from './en';

export default {
  'item.monsterFallback': 'Příšera {type}',
  'item.towerKeeper': 'Strážce věže',
  'item.bicheiro': 'Bicheiro',
} satisfies Partial<Record<keyof typeof en, string>>;
