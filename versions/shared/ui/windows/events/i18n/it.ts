/** Italian text of the `events` window. */

import type en from './en';

export default {
  'goldenArcher.title': 'Golden Archer',
  'goldenArcher.intro1': 'Portami le tue Rena',
  'goldenArcher.intro2': 'e io le registrerò.',
  'goldenArcher.intro3': 'Chi insiste viene ricompensato.',
  'goldenArcher.renaLabel': "Rena nell'inventario",
  'goldenArcher.registeredLabel': 'Rena registrate',
  'goldenArcher.register': 'Registra',
  'entryStatus.open': "Aperto ora",
  'entryStatus.busy': "Un gruppo è dentro",
  'entryStatus.running': "In corso",
  'entryStatus.opensIn': "Apre tra {time}",
} satisfies Partial<Record<keyof typeof en, string>>;
