/** fa text of `versions/shared/monsters`. */

import type en from './en';

export default {
  'item.monsterFallback': 'هیولا {type}',
  'item.towerKeeper': 'نگهبان برج',
} satisfies Partial<Record<keyof typeof en, string>>;
