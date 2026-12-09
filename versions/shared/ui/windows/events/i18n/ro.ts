/** Romanian text of the `events` window. */

import type en from './en';

export default {
  'goldenArcher.title': 'Golden Archer',
  'goldenArcher.intro1': 'Adu-mi Rena ta',
  'goldenArcher.intro2': 'și o voi înregistra.',
  'goldenArcher.intro3': 'Răbdarea își are răsplata.',
  'goldenArcher.renaLabel': 'Rena în inventar',
  'goldenArcher.registeredLabel': 'Rena înregistrate',
  'goldenArcher.register': 'Înregistrează',
  'entryStatus.open': "Deschis acum",
  'entryStatus.busy': "Un grup este înăuntru",
  'entryStatus.running': "În desfășurare",
  'entryStatus.opensIn': "Se deschide în {time}",
} satisfies Partial<Record<keyof typeof en, string>>;
