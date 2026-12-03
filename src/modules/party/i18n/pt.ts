/** Portuguese text of the `party` module. */

import type en from './en';

export default {
  'party.cannotReach': 'Não foi possível chegar até {name}. Confira se o membro está online e se você tem acesso ao mapa pelo Move.',
  'party.joined': 'Você entrou no grupo.',
} satisfies Partial<Record<keyof typeof en, string>>;
