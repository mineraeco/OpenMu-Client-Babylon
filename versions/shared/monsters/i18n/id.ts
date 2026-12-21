/** id text of `versions/shared/monsters`. */

import type en from './en';

export default {
  'item.monsterFallback': 'Monster {type}',
  'item.towerKeeper': 'Penjaga Menara',
  'item.bicheiro': 'Bicheiro',
  'item.bankEmissary': "Utusan Klan Bankir",
} satisfies Partial<Record<keyof typeof en, string>>;
