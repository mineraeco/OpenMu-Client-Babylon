/** tr text of `versions/shared/ui/windows/party`. */

import type en from './en';

export default {
  'party.online': "Çevrimiçi",
  'party.go': "Git",
  'party.goTo': "{name} adlı oyuncuya git",
  'party.recruit': "AutoParty aç",
  'party.guildOnly': "Yalnızca lonca üyeleri",
  'party.openGroups': "Açık gruplar",
  'party.noOpenGroups': "Bu kanalda açık grup yok.",
  'party.transfer': "Liderlik {name} adlı oyuncuya devredilsin mi?",
  'party.unavailable': "Grup değişti veya işlem kullanılamıyor.",
  'party.title': 'Grup',
  'party.leader': 'Grup lideri',
  'party.leave': 'Gruptan ayrıl',
  'party.kick': 'Gruptan at: {name}',
  'party.nearby': 'Yakındaki oyuncular',
  'party.nearbyEmpty': 'Davet etmek için bir oyuncunun yanında dur.',
  'party.tradeWith': '{name} ile takas yap',
  'party.notInParty': 'Grupta değilsin.',
  'party.invite': 'Davet et',
  'party.shop': 'Dükkan',
} satisfies Partial<Record<keyof typeof en, string>>;
