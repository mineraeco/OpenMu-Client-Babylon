/** Vietnamese text of the `buff_bar` HUD element. */

import type en from './en';

export default {
  'buff.debuff': 'Bất lợi',
  'buff.remainingSec': '{seconds} giây',
  'buff.remainingMin': '{minutes} phút {seconds} giây',
  'buff.gensName': "Chiến thắng {gens}",
  'buff.gensBonus': "+{experience}% kinh nghiệm, +{drop}% rơi vật phẩm",
  'buff.gensWeek': "Tuần này, nhờ thắng cuộc chiến Gens ở Vulcanus",
} satisfies Partial<Record<keyof typeof en, string>>;
