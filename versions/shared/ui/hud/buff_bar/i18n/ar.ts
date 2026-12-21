/** ar text of `versions/shared/ui/hud/buff_bar`. */

import type en from './en';

export default {
  'buff.debuff': 'إضعاف',
  'buff.remainingSec': '{seconds} ث',
  'buff.remainingMin': '{minutes} د {seconds} ث',
  'buff.gensName': "انتصار {gens}",
  'buff.gensBonus': "+{experience}% خبرة، +{drop}% سقوط العناصر",
  'buff.gensWeek': "هذا الأسبوع، للفوز بحرب Gens في Vulcanus",
} satisfies Partial<Record<keyof typeof en, string>>;
