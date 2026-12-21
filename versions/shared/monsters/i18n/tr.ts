/** tr text of `versions/shared/monsters`. */

import type en from './en';

export default {
  'item.monsterFallback': 'Canavar {type}',
  'item.towerKeeper': 'Kule Muhafızı',
  'item.bicheiro': 'Bicheiro',
  'item.bankEmissary': "Banka Klanı Elçisi",
} satisfies Partial<Record<keyof typeof en, string>>;
