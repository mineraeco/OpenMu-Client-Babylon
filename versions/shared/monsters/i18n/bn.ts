/** bn text of `versions/shared/monsters`. */

import type en from './en';

export default {
  'item.monsterFallback': 'দানব {type}',
  'item.towerKeeper': 'মিনারের রক্ষক',
  'item.bicheiro': 'Bicheiro',
} satisfies Partial<Record<keyof typeof en, string>>;
