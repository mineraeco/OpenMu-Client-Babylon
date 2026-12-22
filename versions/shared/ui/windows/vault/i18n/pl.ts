/** Polish text of the `vault` window. */

import type en from './en';

export default {
  'vault.depositJewels': "Przenieś klejnoty",
  'vault.sort': "Uporządkuj skrzynię",
  'vault.depositJewelsHint': 'Przenieś wszystkie klejnoty z ekwipunku do magazynu',
  'vault.title': 'Magazyn',
  'vault.unlocked': 'Odblokowany',
  'vault.locked': 'Zablokowany',
  'vault.fee': 'Opłata',
  'vault.deposit': 'Wpłać Zen',
  'vault.withdraw': 'Wypłać Zen',
  'vault.pin': 'PIN magazynu',
  'vault.tab': "Skrzynia {tab}",
  'vault.buyTab': "Kup kolejną zakładkę skrzyni w sklepie WCoin",
} satisfies Partial<Record<keyof typeof en, string>>;
