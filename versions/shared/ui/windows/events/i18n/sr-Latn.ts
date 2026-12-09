/** sr-Latn text of `versions/shared/ui/windows/events`. */

import type en from './en';

export default {
  'goldenArcher.title': 'Zlatni strelac',
  'goldenArcher.intro1': 'Donesi mi svoju Renu',
  'goldenArcher.intro2': 'i ja ću je registrovati.',
  'goldenArcher.intro3': 'Vredne čeka nagrada.',
  'goldenArcher.renaLabel': 'Rena u inventaru',
  'goldenArcher.registeredLabel': 'Registrovana Rena',
  'goldenArcher.register': 'Registruj',
  'entryStatus.open': "Otvoreno",
  'entryStatus.busy': "Grupa je unutra",
  'entryStatus.running': "U toku",
  'entryStatus.opensIn': "Otvara se za {time}",
} satisfies Partial<Record<keyof typeof en, string>>;
