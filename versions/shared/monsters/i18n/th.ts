/** Thai text of `versions/shared/monsters`. */

import type en from './en';

export default {
  'item.monsterFallback': 'มอนสเตอร์ {type}',
  'item.towerKeeper': 'ผู้พิทักษ์หอคอย',
} satisfies Partial<Record<keyof typeof en, string>>;
