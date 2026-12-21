/** ca text of `versions/shared/monsters`. */

import type en from './en';

export default {
  'item.monsterFallback': 'Monstre {type}',
  'item.towerKeeper': 'Guardià de la Torre',
  'item.bicheiro': 'Bicheiro',
  'item.bankEmissary': "Emissari del Clan Bancari",
} satisfies Partial<Record<keyof typeof en, string>>;
