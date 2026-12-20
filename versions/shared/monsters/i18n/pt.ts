/** Portuguese text of `versions/shared/monsters`. */

import type en from './en';

export default {
  'item.monsterFallback': 'Monstro {type}',
  'item.towerKeeper': 'Guardião da Torre',
  'item.bicheiro': 'Bicheiro',
} satisfies Partial<Record<keyof typeof en, string>>;
