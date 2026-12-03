/** sr-Latn text of `versions/shared/ui/windows/party`. */

import type en from './en';

export default {
  'party.online': "Na mreži",
  'party.go': "Idi",
  'party.goTo': "Idi do igrača {name}",
  'party.recruit': "Otvori AutoParty",
  'party.guildOnly': "Samo članovi gilde",
  'party.openGroups': "Otvorene grupe",
  'party.noOpenGroups': "Na kanalu nema otvorenih grupa.",
  'party.transfer': "Preneti vođstvo na igrača {name}?",
  'party.unavailable': "Grupa se promenila ili radnja nije dostupna.",
  'party.title': 'Grupa',
  'party.leader': 'Vođa grupe',
  'party.leave': 'Napusti grupu',
  'party.kick': 'Izbaci iz grupe: {name}',
  'party.nearby': 'Igrači u blizini',
  'party.nearbyEmpty': 'Stani pored igrača da ga pozoveš.',
  'party.tradeWith': 'Razmena sa igračem {name}',
  'party.notInParty': 'Nisi u grupi.',
  'party.invite': 'Pozovi',
  'party.shop': 'Prodavnica',
} satisfies Partial<Record<keyof typeof en, string>>;
