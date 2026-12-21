/** bn text of `versions/shared/monsters`. */

import type en from './en';

export default {
  'item.monsterFallback': 'দানব {type}',
  'item.towerKeeper': 'মিনারের রক্ষক',
  'item.bicheiro': 'Bicheiro',
  'item.bankEmissary': "ব্যাংকার গোত্রের দূত",
} satisfies Partial<Record<keyof typeof en, string>>;
