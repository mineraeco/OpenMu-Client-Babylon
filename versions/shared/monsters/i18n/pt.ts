/** Portuguese text of `versions/shared/monsters`. */

import type en from './en';

export default {
  'item.monsterFallback': 'Monstro {type}',
  'item.towerKeeper': 'Guardião da Torre',
} satisfies Partial<Record<keyof typeof en, string>>;
