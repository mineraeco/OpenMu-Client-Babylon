/** German text of `versions/shared/monsters`. */

import type en from './en';

export default {
  'item.monsterFallback': 'Monster {type}',
  'item.towerKeeper': 'Turmwächter',
  'item.bicheiro': 'Bicheiro',
  'item.bankEmissary': "Gesandter des Bankclans",
} satisfies Partial<Record<keyof typeof en, string>>;
