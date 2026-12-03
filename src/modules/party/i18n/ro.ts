/** Romanian text of the `party` module. */

import type en from './en';

export default {
  'party.cannotReach': "Nu poți ajunge la {name}. Verifică dacă este online și dacă te poți deplasa pe harta sa.",
  'party.joined': 'Ai intrat în grup.',
} satisfies Partial<Record<keyof typeof en, string>>;
