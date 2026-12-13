/** sr-Latn text of `versions/shared/monsters`. */

import type en from './en';

export default {
  'item.monsterFallback': 'Čudovište {type}',
  'item.towerKeeper': 'Čuvar kule',
} satisfies Partial<Record<keyof typeof en, string>>;
