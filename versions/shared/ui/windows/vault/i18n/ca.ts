/** ca text of `versions/shared/ui/windows/vault`. */

import type en from './en';

export default {
  'vault.depositJewels': "Mou les joies",
  'vault.sort': "Ordenar el bagul",
  'vault.depositJewelsHint': 'Mou totes les joies de l\'inventari al magatzem',
  'vault.title': 'Magatzem',
  'vault.unlocked': 'Desbloquejat',
  'vault.locked': 'Bloquejat',
  'vault.fee': 'Tarifa',
  'vault.deposit': 'Desa Zen',
  'vault.withdraw': 'Retira Zen',
  'vault.pin': 'PIN del magatzem',
  'vault.tab': "Bagul {tab}",
  'vault.buyTab': "Compra una altra pestanya del bagul a la botiga WCoin",
} satisfies Partial<Record<keyof typeof en, string>>;
