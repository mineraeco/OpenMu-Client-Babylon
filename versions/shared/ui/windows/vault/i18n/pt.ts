/** Portuguese text of the `vault` window. */

import type en from './en';

export default {
  'vault.depositJewels': 'Guardar Joias',
  'vault.sort': "Organizar baú",
  'vault.depositJewelsHint': 'Mover todas as joias do inventário para o baú',

  'vault.title': 'Baú',
  'vault.unlocked': 'Destrancado',
  'vault.locked': 'Trancado',
  'vault.fee': 'Taxa',
  'vault.deposit': 'Guardar Zen',
  'vault.withdraw': 'Retirar Zen',
  'vault.pin': 'PIN do baú',
  'vault.tab': "Baú {tab}",
  'vault.buyTab': "Compre mais uma aba do baú na loja WCoin",
} satisfies Partial<Record<keyof typeof en, string>>;
