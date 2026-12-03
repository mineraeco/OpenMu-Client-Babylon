/** eu text of `src/modules/party`. */

import type en from './en';

export default {
  'party.cannotReach': "Ezin zara {name} jokalariarengana iritsi. Egiaztatu konektatuta dagoela eta haren mapara joan zaitezkeela.",
  'party.joined': 'Taldean sartu zara.',
} satisfies Partial<Record<keyof typeof en, string>>;
