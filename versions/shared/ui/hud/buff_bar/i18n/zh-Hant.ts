/** zh-Hant text of `versions/shared/ui/hud/buff_bar`. */

import type en from './en';

export default {
  'buff.debuff': '減益',
  'buff.remainingSec': '{seconds}秒',
  'buff.remainingMin': '{minutes}分{seconds}秒',
  'buff.gensName': "{gens}勝利",
  'buff.gensBonus': "經驗+{experience}%，物品掉落+{drop}%",
  'buff.gensWeek': "本週，因贏得武爾坎努斯的家族戰爭",
} satisfies Partial<Record<keyof typeof en, string>>;
