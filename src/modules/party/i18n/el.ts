/** el text of `src/modules/party`. */

import type en from './en';

export default {
  'party.cannotReach': "Δεν είναι δυνατή η μετάβαση στον παίκτη {name}. Έλεγξε αν είναι συνδεδεμένος και αν μπορείς να μεταβείς στον χάρτη του.",
  'party.joined': 'Μπήκατε στην ομάδα.',
} satisfies Partial<Record<keyof typeof en, string>>;
