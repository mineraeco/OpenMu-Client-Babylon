/** Romanian text of the `party` window. */

import type en from './en';

export default {
  'party.online': "Online",
  'party.go': "Mergi",
  'party.goTo': "Mergi la {name}",
  'party.recruit': "Deschide AutoParty",
  'party.guildOnly': "Doar membrii breslei",
  'party.openGroups': "Grupuri deschise",
  'party.noOpenGroups': "Niciun grup deschis pe acest canal.",
  'party.transfer': "Transferi conducerea către {name}?",
  'party.unavailable': "Grupul s-a schimbat sau acțiunea nu este disponibilă.",
  'party.title': 'Grup',
  'party.leader': 'Liderul grupului',
  'party.leave': 'Părăsește grupul',
  'party.kick': 'Dă afară pe {name}',
  'party.nearby': 'Jucători din apropiere',
  'party.nearbyEmpty': 'Stai lângă un jucător ca să îl inviți.',
  'party.tradeWith': 'Schimbă cu {name}',
  'party.notInParty': 'Nu ești într-un grup.',
  'party.invite': 'Invită',
  'party.shop': 'Magazin',
} satisfies Partial<Record<keyof typeof en, string>>;
