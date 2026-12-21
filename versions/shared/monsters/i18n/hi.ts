/** hi text of `versions/shared/monsters`. */

import type en from './en';

export default {
  'item.monsterFallback': 'मॉन्स्टर {type}',
  'item.towerKeeper': 'मीनार का रक्षक',
  'item.bicheiro': 'Bicheiro',
  'item.bankEmissary': "बैंकर कबीले का दूत",
} satisfies Partial<Record<keyof typeof en, string>>;
