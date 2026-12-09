/** German text of the `events` window. */

import type en from './en';

export default {
  'goldenArcher.title': 'Golden Archer',
  'goldenArcher.intro1': 'Bring mir deine Rena',
  'goldenArcher.intro2': 'und ich trage sie ein.',
  'goldenArcher.intro3': 'Wer beharrlich ist, wird belohnt.',
  'goldenArcher.renaLabel': 'Rena im Inventar',
  'goldenArcher.registeredLabel': 'Eingetragene Rena',
  'goldenArcher.register': 'Eintragen',
  'entryStatus.open': "Jetzt offen",
  'entryStatus.busy': "Eine Gruppe ist drin",
  'entryStatus.running': "Läuft",
  'entryStatus.opensIn': "Öffnet in {time}",
} satisfies Partial<Record<keyof typeof en, string>>;
