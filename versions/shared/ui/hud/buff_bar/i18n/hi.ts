/** hi text of `versions/shared/ui/hud/buff_bar`. */

import type en from './en';

export default {
  'buff.debuff': 'डीबफ़',
  'buff.remainingSec': '{seconds} सेकंड',
  'buff.remainingMin': '{minutes} मिनट {seconds} सेकंड',
  'buff.gensName': "{gens} की जीत",
  'buff.gensBonus': "+{experience}% अनुभव, +{drop}% आइटम ड्रॉप",
  'buff.gensWeek': "इस हफ्ते, Vulcanus में Gens युद्ध जीतने के लिए",
} satisfies Partial<Record<keyof typeof en, string>>;
