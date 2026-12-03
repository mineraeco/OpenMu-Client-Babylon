/** cs text of `versions/shared/ui/windows/party`. */

import type en from './en';

export default {
  'party.online': "Online",
  'party.go': "Jít",
  'party.goTo': "Jít za {name}",
  'party.recruit': "Otevřít AutoParty",
  'party.guildOnly': "Jen členové gildy",
  'party.openGroups': "Otevřené skupiny",
  'party.noOpenGroups': "Na tomto kanálu nejsou otevřené skupiny.",
  'party.transfer': "Předat vedení hráči {name}?",
  'party.unavailable': "Skupina se změnila nebo akce není dostupná.",
  'party.title': 'Družina',
  'party.leader': 'Vůdce družiny',
  'party.leave': 'Opustit družinu',
  'party.kick': 'Vyhodit hráče {name}',
  'party.nearby': 'Hráči poblíž',
  'party.nearbyEmpty': 'Postav se vedle hráče, kterého chceš pozvat.',
  'party.tradeWith': 'Obchodovat s hráčem {name}',
  'party.notInParty': 'Nejsi v družině.',
  'party.invite': 'Pozvat',
  'party.shop': 'Obchod',
} satisfies Partial<Record<keyof typeof en, string>>;
