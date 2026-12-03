/** German text of the `party` module. */

import type en from './en';

export default {
  'party.cannotReach': "{name} ist nicht erreichbar. Prüfe, ob das Mitglied online ist und du zu seiner Karte reisen kannst.",
  'party.joined': 'Du bist der Gruppe beigetreten.',
} satisfies Partial<Record<keyof typeof en, string>>;
