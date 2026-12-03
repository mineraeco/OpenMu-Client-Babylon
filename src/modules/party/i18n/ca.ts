/** ca text of `src/modules/party`. */

import type en from './en';

export default {
  'party.cannotReach': "No pots arribar fins a {name}. Comprova si és en línia i si pots anar al seu mapa.",
  'party.joined': 'Ara formes part del grup.',
} satisfies Partial<Record<keyof typeof en, string>>;
