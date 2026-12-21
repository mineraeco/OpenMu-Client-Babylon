/** Japanese text of `versions/shared/monsters`. */

import type en from './en';

export default {
  'item.monsterFallback': 'モンスター {type}',
  'item.towerKeeper': '塔の番人',
  'item.bicheiro': 'Bicheiro',
  'item.bankEmissary': "銀行クランの使者",
} satisfies Partial<Record<keyof typeof en, string>>;
