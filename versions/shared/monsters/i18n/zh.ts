/** Chinese text of `versions/shared/monsters`. */

import type en from './en';

export default {
  'item.monsterFallback': '怪物 {type}',
  'item.towerKeeper': '守塔人',
  'item.bicheiro': 'Bicheiro',
  'item.bankEmissary': "银行氏族使者",
} satisfies Partial<Record<keyof typeof en, string>>;
