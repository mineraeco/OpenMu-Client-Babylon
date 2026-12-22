/** sr-Latn text of `versions/shared/ui/windows/vault`. */

import type en from './en';

export default {
  'vault.depositJewels': "Premesti dragulje",
  'vault.sort': "Sredi kovčeg",
  'vault.depositJewelsHint': 'Premesti sve dragulje iz inventara u skladište',
  'vault.title': 'Skladište',
  'vault.unlocked': 'Otključano',
  'vault.locked': 'Zaključano',
  'vault.fee': 'Naknada',
  'vault.deposit': 'Ostavi Zen',
  'vault.withdraw': 'Uzmi Zen',
  'vault.pin': 'PIN skladišta',
  'vault.tab': "Kovčeg {tab}",
  'vault.buyTab': "Kupi još jednu karticu kovčega u WCoin prodavnici",
} satisfies Partial<Record<keyof typeof en, string>>;
