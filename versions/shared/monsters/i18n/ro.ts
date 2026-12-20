/** Romanian text of `versions/shared/monsters`. */

import type en from './en';

export default {
  'item.monsterFallback': 'Monstru {type}',
  'item.towerKeeper': 'Păzitorul turnului',
  'item.bicheiro': 'Bicheiro',
} satisfies Partial<Record<keyof typeof en, string>>;
