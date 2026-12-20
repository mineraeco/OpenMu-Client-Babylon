/** French text of `versions/shared/monsters`. */

import type en from './en';

export default {
  'item.monsterFallback': 'Monstre {type}',
  'item.towerKeeper': 'Gardien de la tour',
  'item.bicheiro': 'Bicheiro',
} satisfies Partial<Record<keyof typeof en, string>>;
