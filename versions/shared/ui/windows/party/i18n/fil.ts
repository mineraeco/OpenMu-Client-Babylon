/** fil text of `versions/shared/ui/windows/party`. */

import type en from './en';

export default {
  'party.online': "Online",
  'party.go': "Pumunta",
  'party.goTo': "Pumunta kay {name}",
  'party.recruit': "Buksan ang AutoParty",
  'party.guildOnly': "Mga miyembro lang ng guild",
  'party.openGroups': "Mga bukas na grupo",
  'party.noOpenGroups': "Walang bukas na grupo sa channel na ito.",
  'party.transfer': "Ilipat ang pamumuno kay {name}?",
  'party.unavailable': "Nagbago ang grupo o hindi magagamit ang aksyon.",
  'party.title': 'Party',
  'party.leader': 'Lider ng party',
  'party.leave': 'Umalis sa party',
  'party.kick': 'Alisin si {name}',
  'party.nearby': 'Mga manlalaro sa malapit',
  'party.nearbyEmpty': 'Tumayo sa tabi ng isang manlalaro para mag-imbita.',
  'party.tradeWith': 'Makipagpalitan kay {name}',
  'party.notInParty': 'Wala sa isang party.',
  'party.invite': 'Imbitahan',
  'party.shop': 'Tindahan',
} satisfies Partial<Record<keyof typeof en, string>>;
