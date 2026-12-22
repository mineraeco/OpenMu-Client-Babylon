/** Italian text of the `vault` window. */

import type en from './en';

export default {
  'vault.depositJewels': "Sposta gioielli",
  'vault.sort': "Riordina il baule",
  'vault.depositJewelsHint': 'Sposta tutti i gioielli dall’inventario al deposito',

  'vault.title': 'Deposito',
  'vault.unlocked': 'Sbloccato',
  'vault.locked': 'Bloccato',
  'vault.fee': 'Tassa',
  'vault.deposit': 'Deposita Zen',
  'vault.withdraw': 'Preleva Zen',
  'vault.pin': 'PIN del deposito',
  'vault.tab': "Baule {tab}",
  'vault.buyTab': "Compra un'altra scheda del baule nel negozio WCoin",
} satisfies Partial<Record<keyof typeof en, string>>;
