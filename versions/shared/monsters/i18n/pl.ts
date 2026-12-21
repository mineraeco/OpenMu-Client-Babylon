/** Polish text of `versions/shared/monsters`. */

import type en from './en';

export default {
  'item.monsterFallback': 'Potwór {type}',
  'item.towerKeeper': 'Strażnik Wieży',
  'item.bicheiro': 'Bicheiro',
  'item.bankEmissary': "Wysłannik Klanu Bankowego",
} satisfies Partial<Record<keyof typeof en, string>>;
