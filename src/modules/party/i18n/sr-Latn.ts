/** sr-Latn text of `src/modules/party`. */

import type en from './en';

export default {
  'party.cannotReach': "Ne možeš doći do igrača {name}. Proveri da li je na mreži i da li možeš da pređeš na njegovu mapu.",
  'party.joined': 'Sada si u grupi.',
} satisfies Partial<Record<keyof typeof en, string>>;
