/** zh-Hant text of `versions/shared/ui/windows/party`. */

import type en from './en';

export default {
  'party.online': "在線",
  'party.go': "前往",
  'party.goTo': "前往{name}身邊",
  'party.recruit': "開啟 AutoParty",
  'party.guildOnly': "僅限戰盟成員",
  'party.openGroups': "招募中的隊伍",
  'party.noOpenGroups': "此頻道沒有正在招募的隊伍。",
  'party.transfer': "將隊長轉讓給 {name}？",
  'party.unavailable': "隊伍已變更或無法執行此操作。",
  'party.title': '隊伍',
  'party.leader': '隊長',
  'party.leave': '離開隊伍',
  'party.kick': '踢出玩家{name}',
  'party.nearby': '附近的玩家',
  'party.nearbyEmpty': '站在玩家旁邊即可邀請。',
  'party.tradeWith': '與玩家{name}交易',
  'party.notInParty': '你不在隊伍中。',
  'party.invite': '邀請',
  'party.shop': '商店',
} satisfies Partial<Record<keyof typeof en, string>>;
