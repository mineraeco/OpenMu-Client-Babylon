/** Korean text of the `buff_bar` HUD element. */

import type en from './en';

export default {
  'buff.debuff': '디버프',
  'buff.remainingSec': '{seconds}초',
  'buff.remainingMin': '{minutes}분 {seconds}초',
  'buff.gensName': "{gens} 승리",
  'buff.gensBonus': "경험치 +{experience}%, 아이템 드롭 +{drop}%",
  'buff.gensWeek': "이번 주, 불카누스 겐스 전쟁 승리 보상",
} satisfies Partial<Record<keyof typeof en, string>>;
