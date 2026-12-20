/** Vietnamese text of `versions/shared/monsters`. */

import type en from './en';

export default {
  'item.monsterFallback': 'Quái vật {type}',
  'item.towerKeeper': 'Người Giữ Tháp',
  'item.bicheiro': 'Bicheiro',
} satisfies Partial<Record<keyof typeof en, string>>;
