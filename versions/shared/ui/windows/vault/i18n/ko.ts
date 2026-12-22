/** Korean text of the `vault` window. */

import type en from './en';

export default {
  'vault.depositJewels': "보석 이동",
  'vault.sort': "창고 정리",
  'vault.depositJewelsHint': '인벤토리의 보석을 모두 창고로 옮깁니다',

  'vault.title': '창고',
  'vault.unlocked': '잠금 해제',
  'vault.locked': '잠김',
  'vault.fee': '수수료',
  'vault.deposit': '젠 맡기기',
  'vault.withdraw': '젠 찾기',
  'vault.pin': '창고 비밀번호',
  'vault.tab': "창고 {tab}",
  'vault.buyTab': "WCoin 상점에서 창고 탭을 하나 더 구매",
} satisfies Partial<Record<keyof typeof en, string>>;
