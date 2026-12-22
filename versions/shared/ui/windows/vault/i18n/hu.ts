/** hu text of `versions/shared/ui/windows/vault`. */

import type en from './en';

export default {
  'vault.depositJewels': "Ékkövek áthelyezése",
  'vault.sort': "Láda rendezése",
  'vault.depositJewelsHint': 'Minden ékkő áthelyezése a leltárból a raktárba',
  'vault.title': 'Raktár',
  'vault.unlocked': 'Feloldva',
  'vault.locked': 'Zárolva',
  'vault.fee': 'Díj',
  'vault.deposit': 'Zen berakása',
  'vault.withdraw': 'Zen kivétele',
  'vault.pin': 'Raktár-PIN',
  'vault.tab': "{tab}. láda",
  'vault.buyTab': "Vegyél még egy ládafület a WCoin boltban",
} satisfies Partial<Record<keyof typeof en, string>>;
