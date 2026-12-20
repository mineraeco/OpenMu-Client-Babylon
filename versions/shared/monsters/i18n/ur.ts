/** ur text of `versions/shared/monsters`. */

import type en from './en';

export default {
  'item.monsterFallback': 'مونسٹر {type}',
  'item.towerKeeper': 'مینار کا محافظ',
  'item.bicheiro': 'Bicheiro',
} satisfies Partial<Record<keyof typeof en, string>>;
