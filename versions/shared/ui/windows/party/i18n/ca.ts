/** ca text of `versions/shared/ui/windows/party`. */

import type en from './en';

export default {
  'party.online': "En línia",
  'party.go': "Ves-hi",
  'party.goTo': "Ves amb {name}",
  'party.recruit': "Obre AutoParty",
  'party.guildOnly': "Només membres del gremi",
  'party.openGroups': "Grups oberts",
  'party.noOpenGroups': "No hi ha grups oberts en aquest canal.",
  'party.transfer': "Vols transferir el lideratge a {name}?",
  'party.unavailable': "El grup ha canviat o l’acció no està disponible.",
  'party.title': 'Grup',
  'party.leader': 'Líder del grup',
  'party.leave': 'Surt del grup',
  'party.kick': 'Expulsa {name}',
  'party.nearby': 'Jugadors propers',
  'party.nearbyEmpty': 'Posa\'t al costat d\'un jugador per convidar-lo.',
  'party.tradeWith': 'Intercanvia amb {name}',
  'party.notInParty': 'No ets en cap grup.',
  'party.invite': 'Convida',
  'party.shop': 'Botiga',
} satisfies Partial<Record<keyof typeof en, string>>;
