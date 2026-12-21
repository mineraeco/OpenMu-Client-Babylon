/** ar text of `versions/shared/monsters`. */

import type en from './en';

export default {
  'item.monsterFallback': 'الوحش {type}',
  'item.towerKeeper': 'حارس البرج',
  'item.bicheiro': 'Bicheiro',
  'item.bankEmissary': "مبعوث عشيرة المصرفيين",
} satisfies Partial<Record<keyof typeof en, string>>;
