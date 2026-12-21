/** Chinese text of the `buff_bar` HUD element. */

import type en from './en';

export default {
  'buff.debuff': '负面效果',
  'buff.remainingSec': '{seconds} 秒',
  'buff.remainingMin': '{minutes} 分 {seconds} 秒',
  'buff.gensName': "{gens}胜利",
  'buff.gensBonus': "经验+{experience}%，物品掉落+{drop}%",
  'buff.gensWeek': "本周，因赢得武尔坎努斯的家族战争",
} satisfies Partial<Record<keyof typeof en, string>>;
