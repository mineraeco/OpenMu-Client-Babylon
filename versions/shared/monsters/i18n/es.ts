/** Spanish text of `versions/shared/monsters`. */

import type en from './en';

export default {
  'item.monsterFallback': 'Monstruo {type}',
  'item.towerKeeper': 'Guardián de la Torre',
  'item.bicheiro': 'Bichero',
  'item.bankEmissary': "Emisario del Clan Bancario",
} satisfies Partial<Record<keyof typeof en, string>>;
