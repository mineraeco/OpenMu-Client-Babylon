/** Korean text of `versions/shared/monsters`. */

import type en from './en';

export default {
  'item.monsterFallback': '몬스터 {type}',
  'item.towerKeeper': '탑지기',
  'item.bicheiro': 'Bicheiro',
  'item.bankEmissary': "은행 클랜의 사절",
} satisfies Partial<Record<keyof typeof en, string>>;
