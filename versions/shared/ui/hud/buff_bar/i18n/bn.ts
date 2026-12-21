/** bn text of `versions/shared/ui/hud/buff_bar`. */

import type en from './en';

export default {
  'buff.debuff': 'ডিবাফ',
  'buff.remainingSec': '{seconds} সেকেন্ড',
  'buff.remainingMin': '{minutes} মিনিট {seconds} সেকেন্ড',
  'buff.gensName': "{gens}-এর জয়",
  'buff.gensBonus': "+{experience}% অভিজ্ঞতা, +{drop}% আইটেম ড্রপ",
  'buff.gensWeek': "এই সপ্তাহে, Vulcanus-এ Gens যুদ্ধ জেতার জন্য",
} satisfies Partial<Record<keyof typeof en, string>>;
