/** German text of the `vault` window. */

import type en from './en';

export default {
  'vault.depositJewels': "Juwelen verschieben",
  'vault.sort': "Truhe ordnen",
  'vault.depositJewelsHint': 'Alle Juwelen aus dem Inventar ins Lager legen',

  'vault.title': 'Lager',
  'vault.unlocked': 'Entsperrt',
  'vault.locked': 'Gesperrt',
  'vault.fee': 'Gebühr',
  'vault.deposit': 'Zen einlagern',
  'vault.withdraw': 'Zen abheben',
  'vault.pin': 'Lager-PIN',
  'vault.tab': "Truhe {tab}",
  'vault.buyTab': "Kaufe im WCoin-Shop einen weiteren Truhen-Reiter",
} satisfies Partial<Record<keyof typeof en, string>>;
