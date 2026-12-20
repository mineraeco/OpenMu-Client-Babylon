/** fil text of `versions/shared/monsters`. */

import type en from './en';

export default {
  'item.monsterFallback': 'Halimaw {type}',
  'item.towerKeeper': 'Bantay ng Tore',
  'item.bicheiro': 'Bicheiro',
} satisfies Partial<Record<keyof typeof en, string>>;
