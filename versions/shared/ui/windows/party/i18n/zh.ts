/** Chinese text of the `party` window. */

import type en from './en';

export default {
  'party.online': "在线",
  'party.go': "前往",
  'party.goTo': "前往{name}身边",
  'party.recruit': "开启 AutoParty",
  'party.guildOnly': "仅限战盟成员",
  'party.openGroups': "招募中的队伍",
  'party.noOpenGroups': "此频道没有正在招募的队伍。",
  'party.transfer': "将队长转让给 {name}？",
  'party.unavailable': "队伍已变更或无法执行此操作。",
  'party.title': '队伍',
  'party.leader': '队长',
  'party.leave': '离开队伍',
  'party.kick': '踢出 {name}',
  'party.nearby': '附近的玩家',
  'party.nearbyEmpty': '站到玩家旁边即可邀请。',
  'party.tradeWith': '与 {name} 交易',
  'party.notInParty': '你不在队伍中。',
  'party.invite': '邀请',
  'party.shop': '商店',
} satisfies Partial<Record<keyof typeof en, string>>;
