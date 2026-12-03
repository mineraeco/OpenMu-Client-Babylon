/** hu text of `versions/shared/ui/windows/party`. */

import type en from './en';

export default {
  'party.online': "Online",
  'party.go': "Indulás",
  'party.goTo': "Ugrás {name} közelébe",
  'party.recruit': "AutoParty megnyitása",
  'party.guildOnly': "Csak céhtagok",
  'party.openGroups': "Nyitott csapatok",
  'party.noOpenGroups': "Nincs nyitott csapat ezen a csatornán.",
  'party.transfer': "Átadod a vezetést neki: {name}?",
  'party.unavailable': "A csapat megváltozott vagy a művelet nem elérhető.",
  'party.title': 'Csapat',
  'party.leader': 'Csapatvezető',
  'party.leave': 'Kilépés a csapatból',
  'party.kick': 'Kirúgás: {name}',
  'party.nearby': 'Közeli játékosok',
  'party.nearbyEmpty': 'Állj egy játékos mellé a meghíváshoz.',
  'party.tradeWith': 'Csere vele: {name}',
  'party.notInParty': 'Nem vagy csapatban.',
  'party.invite': 'Meghívás',
  'party.shop': 'Bolt',
} satisfies Partial<Record<keyof typeof en, string>>;
