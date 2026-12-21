/** fil text of `versions/shared/monsters`. */

import type en from './en';

export default {
  'item.monsterFallback': 'Halimaw {type}',
  'item.towerKeeper': 'Bantay ng Tore',
  'item.bicheiro': 'Bicheiro',
  'item.bankEmissary': "Sugo ng Klan ng Bangko",
} satisfies Partial<Record<keyof typeof en, string>>;
