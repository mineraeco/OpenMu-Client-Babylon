/** fa text of `versions/shared/ui/hud/buff_bar`. */

import type en from './en';

export default {
  'buff.debuff': 'تضعیف',
  'buff.remainingSec': '{seconds} ثانیه',
  'buff.remainingMin': '{minutes} دقیقه {seconds} ثانیه',
  'buff.gensName': "پیروزی {gens}",
  'buff.gensBonus': "+{experience}% تجربه، +{drop}% افتادن آیتم",
  'buff.gensWeek': "این هفته، برای پیروزی در جنگ Gens در Vulcanus",
} satisfies Partial<Record<keyof typeof en, string>>;
