/** German text of the `party` window. */

import type en from './en';

export default {
  'party.online': "Online",
  'party.go': "Gehen",
  'party.goTo': "Zu {name} gehen",
  'party.recruit': "AutoParty öffnen",
  'party.guildOnly': "Nur Gildenmitglieder",
  'party.openGroups': "Offene Gruppen",
  'party.noOpenGroups': "Keine offenen Gruppen auf diesem Kanal.",
  'party.transfer': "Gruppenleitung an {name} übertragen?",
  'party.unavailable': "Die Gruppe hat sich geändert oder die Aktion ist nicht verfügbar.",
  'party.title': 'Gruppe',
  'party.leader': 'Gruppenleiter',
  'party.leave': 'Gruppe verlassen',
  'party.kick': '{name} hinauswerfen',
  'party.nearby': 'Spieler in der Nähe',
  'party.nearbyEmpty': 'Stell dich neben einen Spieler, um ihn einzuladen.',
  'party.tradeWith': 'Mit {name} handeln',
  'party.notInParty': 'Du bist in keiner Gruppe.',
  'party.invite': 'Einladen',
  'party.shop': 'Laden',
} satisfies Partial<Record<keyof typeof en, string>>;
