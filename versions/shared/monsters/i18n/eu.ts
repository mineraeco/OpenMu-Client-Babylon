/** eu text of `versions/shared/monsters`. */

import type en from './en';

export default {
  'item.monsterFallback': 'Munstroa {type}',
  'item.towerKeeper': 'Dorreko zaindaria',
  'item.bicheiro': 'Bicheiro',
  'item.bankEmissary': "Banku Klanaren Mandataria",
} satisfies Partial<Record<keyof typeof en, string>>;
