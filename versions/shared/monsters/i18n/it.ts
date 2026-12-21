/** Italian text of `versions/shared/monsters`. */

import type en from './en';

export default {
  'item.monsterFallback': 'Mostro {type}',
  'item.towerKeeper': 'Guardiano della Torre',
  'item.bicheiro': 'Bicheiro',
  'item.bankEmissary': "Emissario del Clan Bancario",
} satisfies Partial<Record<keyof typeof en, string>>;
