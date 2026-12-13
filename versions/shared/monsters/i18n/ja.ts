/** Japanese text of `versions/shared/monsters`. */

import type en from './en';

export default {
  'item.monsterFallback': 'モンスター {type}',
  'item.towerKeeper': '塔の番人',
} satisfies Partial<Record<keyof typeof en, string>>;
