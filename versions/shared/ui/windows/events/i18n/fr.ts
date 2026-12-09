/** French text of the `events` window. */

import type en from './en';

export default {
  'goldenArcher.title': 'Golden Archer',
  'goldenArcher.intro1': 'Apportez-moi vos Rena',
  'goldenArcher.intro2': 'et je les enregistrerai.',
  'goldenArcher.intro3': 'La persévérance est récompensée.',
  'goldenArcher.renaLabel': 'Rena dans l’inventaire',
  'goldenArcher.registeredLabel': 'Rena enregistrées',
  'goldenArcher.register': 'Enregistrer',
  'entryStatus.open': "Ouvert",
  'entryStatus.busy': "Un groupe est à l'intérieur",
  'entryStatus.running': "En cours",
  'entryStatus.opensIn': "Ouvre dans {time}",
} satisfies Partial<Record<keyof typeof en, string>>;
