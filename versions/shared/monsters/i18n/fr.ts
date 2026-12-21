/** French text of `versions/shared/monsters`. */

import type en from './en';

export default {
  'item.monsterFallback': 'Monstre {type}',
  'item.towerKeeper': 'Gardien de la tour',
  'item.bicheiro': 'Bicheiro',
  'item.bankEmissary': "Émissaire du Clan bancaire",
} satisfies Partial<Record<keyof typeof en, string>>;
