/** Italian text of the `party` module. */

import type en from './en';

export default {
  'party.cannotReach': "Impossibile raggiungere {name}. Controlla che sia online e che tu possa spostarti sulla sua mappa.",
  'party.joined': 'Sei entrato nel gruppo.',
} satisfies Partial<Record<keyof typeof en, string>>;
