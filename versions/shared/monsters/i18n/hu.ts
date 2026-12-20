/** hu text of `versions/shared/monsters`. */

import type en from './en';

export default {
  'item.monsterFallback': 'Szörny {type}',
  'item.towerKeeper': 'A torony őre',
  'item.bicheiro': 'Bicheiro',
} satisfies Partial<Record<keyof typeof en, string>>;
