/** Bulgarian text of the `buff_bar` HUD element. */

import type en from './en';

export default {
  'buff.debuff': 'Негативен ефект',
  'buff.remainingSec': '{seconds} с',
  'buff.remainingMin': '{minutes} мин {seconds} с',
  'buff.gensName': "Победа на {gens}",
  'buff.gensBonus': "+{experience}% опит, +{drop}% падане на предмети",
  'buff.gensWeek': "Тази седмица, за победата във войната на Gens във Vulcanus",
} satisfies Partial<Record<keyof typeof en, string>>;
