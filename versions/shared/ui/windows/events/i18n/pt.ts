/** Portuguese text of the `events` window. */

import type en from './en';

export default {
  'goldenArcher.title': 'Golden Archer',
  'goldenArcher.intro1': 'Traga-me suas Rena',
  'goldenArcher.intro2': 'e eu as registrarei.',
  'goldenArcher.intro3': 'Quem persiste recebe recompensa.',
  'goldenArcher.renaLabel': 'Rena no inventário',
  'goldenArcher.registeredLabel': 'Rena registradas',
  'goldenArcher.register': 'Registrar',
  'entryStatus.open': "Aberto agora",
  'entryStatus.busy': "Um grupo está lá dentro",
  'entryStatus.running': "Em andamento",
  'entryStatus.opensIn': "Abre em {time}",
} satisfies Partial<Record<keyof typeof en, string>>;
