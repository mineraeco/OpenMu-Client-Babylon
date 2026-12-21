/** zh-Hant text of `versions/shared/monsters`. */

import type en from './en';

export default {
  'item.monsterFallback': '怪物{type}',
  'item.towerKeeper': '守塔人',
  'item.bicheiro': 'Bicheiro',
  'item.bankEmissary': "銀行氏族使者",
} satisfies Partial<Record<keyof typeof en, string>>;
