/** Romanian text of `versions/shared/monsters`. */

import type en from './en';

export default {
  'item.monsterFallback': 'Monstru {type}',
  'item.towerKeeper': 'Păzitorul turnului',
  'item.bicheiro': 'Bicheiro',
  'item.bankEmissary': "Emisarul Clanului Bancar",
} satisfies Partial<Record<keyof typeof en, string>>;
