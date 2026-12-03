/** Spanish text of the `party` module. */

import type en from './en';

export default {
  'party.cannotReach': "No puedes llegar hasta {name}. Comprueba que esté en línea y que puedas viajar a su mapa.",
  'party.joined': 'Te has unido al grupo.',
} satisfies Partial<Record<keyof typeof en, string>>;
