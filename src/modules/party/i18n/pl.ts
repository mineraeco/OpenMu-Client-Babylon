/** Polish text of the `party` module. */

import type en from './en';

export default {
  'party.cannotReach': "Nie można dotrzeć do gracza {name}. Sprawdź, czy jest online i czy możesz przenieść się na jego mapę.",
  'party.joined': 'Dołączasz do drużyny.',
} satisfies Partial<Record<keyof typeof en, string>>;
