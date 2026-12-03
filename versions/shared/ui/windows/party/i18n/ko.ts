/** Korean text of the `party` window. */

import type en from './en';

export default {
  'party.online': "온라인",
  'party.go': "이동",
  'party.goTo': "{name}에게 이동",
  'party.recruit': "AutoParty 열기",
  'party.guildOnly': "길드원만",
  'party.openGroups': "모집 중인 파티",
  'party.noOpenGroups': "이 채널에는 모집 중인 파티가 없습니다.",
  'party.transfer': "{name}에게 파티장을 넘길까요?",
  'party.unavailable': "파티가 변경되었거나 이 작업을 할 수 없습니다.",
  'party.title': '파티',
  'party.leader': '파티장',
  'party.leave': '파티 나가기',
  'party.kick': '{name} 추방',
  'party.nearby': '주변 플레이어',
  'party.nearbyEmpty': '플레이어 옆에 서면 초대할 수 있습니다.',
  'party.tradeWith': '{name}와(과) 거래',
  'party.notInParty': '파티에 속해 있지 않습니다.',
  'party.invite': '초대',
  'party.shop': '상점',
} satisfies Partial<Record<keyof typeof en, string>>;
