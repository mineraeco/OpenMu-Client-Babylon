/** ur text of `versions/shared/ui/hud/buff_bar`. */

import type en from './en';

export default {
  'buff.debuff': 'منفی اثر',
  'buff.remainingSec': '{seconds} سیکنڈ',
  'buff.remainingMin': '{minutes} منٹ {seconds} سیکنڈ',
  'buff.gensName': "{gens} کی فتح",
  'buff.gensBonus': "+{experience}% تجربہ، +{drop}% آئٹم ڈراپ",
  'buff.gensWeek': "اس ہفتے، Vulcanus میں Gens کی جنگ جیتنے پر",
} satisfies Partial<Record<keyof typeof en, string>>;
