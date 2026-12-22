/** Romanian text of the `vault` window. */

import type en from './en';

export default {
  'vault.depositJewels': "Mută bijuteriile",
  'vault.sort': "Aranjează cufărul",
  'vault.depositJewelsHint': 'Mută toate bijuteriile din inventar în depozit',

  'vault.title': 'Seif',
  'vault.unlocked': 'Deblocat',
  'vault.locked': 'Blocat',
  'vault.fee': 'Taxă',
  'vault.deposit': 'Depune Zen',
  'vault.withdraw': 'Retrage Zen',
  'vault.pin': 'PIN-ul seifului',
  'vault.tab': "Cufărul {tab}",
  'vault.buyTab': "Cumpără încă o filă de cufăr din magazinul WCoin",
} satisfies Partial<Record<keyof typeof en, string>>;
