/** Bulgarian text of `versions/shared/monsters`. */

import type en from './en';

export default {
  'item.monsterFallback': 'Чудовище {type}',
  'item.towerKeeper': 'Пазител на кулата',
  'item.bicheiro': 'Bicheiro',
  'item.bankEmissary': "Пратеник на Банковия клан",
} satisfies Partial<Record<keyof typeof en, string>>;
