/** cs text of `src/modules/party`. */

import type en from './en';

export default {
  'party.cannotReach': "K hráči {name} se nelze dostat. Ověř, že je online a můžeš se přesunout na jeho mapu.",
  'party.joined': 'Jsi v družině.',
} satisfies Partial<Record<keyof typeof en, string>>;
