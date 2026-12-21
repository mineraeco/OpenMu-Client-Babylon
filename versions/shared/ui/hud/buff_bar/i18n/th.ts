/** Thai text of the `buff_bar` HUD element. */

import type en from './en';

export default {
  'buff.debuff': 'ดีบัฟ',
  'buff.remainingSec': '{seconds} วิ',
  'buff.remainingMin': '{minutes} นาที {seconds} วิ',
  'buff.gensName': "ชัยชนะ {gens}",
  'buff.gensBonus': "ประสบการณ์ +{experience}% ดรอปไอเทม +{drop}%",
  'buff.gensWeek': "สัปดาห์นี้ จากการชนะสงคราม Gens ที่ Vulcanus",
} satisfies Partial<Record<keyof typeof en, string>>;
