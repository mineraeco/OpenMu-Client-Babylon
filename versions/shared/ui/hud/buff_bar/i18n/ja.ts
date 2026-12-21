/** Japanese text of the `buff_bar` HUD element. */

import type en from './en';

export default {
  'buff.debuff': 'デバフ',
  'buff.remainingSec': '{seconds} 秒',
  'buff.remainingMin': '{minutes} 分 {seconds} 秒',
  'buff.gensName': "{gens}の勝利",
  'buff.gensBonus': "経験値+{experience}%、アイテムドロップ+{drop}%",
  'buff.gensWeek': "今週、ヴルカヌスのゲンス戦争に勝利したため",
} satisfies Partial<Record<keyof typeof en, string>>;
