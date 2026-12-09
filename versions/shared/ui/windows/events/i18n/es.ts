/** Spanish text of the `events` window. */

import type en from './en';

export default {
  'goldenArcher.title': 'Golden Archer',
  'goldenArcher.intro1': 'Tráeme tus Rena',
  'goldenArcher.intro2': 'y yo las registraré.',
  'goldenArcher.intro3': 'Los constantes reciben recompensa.',
  'goldenArcher.renaLabel': 'Rena en el inventario',
  'goldenArcher.registeredLabel': 'Rena registradas',
  'goldenArcher.register': 'Registrar',
  'entryStatus.open': "Abierto ahora",
  'entryStatus.busy': "Un grupo está dentro",
  'entryStatus.running': "En curso",
  'entryStatus.opensIn': "Abre en {time}",
} satisfies Partial<Record<keyof typeof en, string>>;
