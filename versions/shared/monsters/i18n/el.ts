/** el text of `versions/shared/monsters`. */

import type en from './en';

export default {
  'item.monsterFallback': 'Τέρας {type}',
  'item.towerKeeper': 'Φύλακας του Πύργου',
  'item.bicheiro': 'Bicheiro',
  'item.bankEmissary': "Απεσταλμένος της Τραπεζικής Φατρίας",
} satisfies Partial<Record<keyof typeof en, string>>;
