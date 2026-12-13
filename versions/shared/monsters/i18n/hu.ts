/** hu text of `versions/shared/monsters`. */

import type en from './en';

export default {
  'item.monsterFallback': 'Szörny {type}',
  'item.towerKeeper': 'A torony őre',
} satisfies Partial<Record<keyof typeof en, string>>;
