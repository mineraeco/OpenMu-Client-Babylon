/** uk text of `versions/shared/ui/hud/buff_bar`. */

import type en from './en';

export default {
  'buff.debuff': 'Послаблення',
  'buff.remainingSec': '{seconds} с',
  'buff.remainingMin': '{minutes} хв {seconds} с',
  'buff.gensName': "Перемога {gens}",
  'buff.gensBonus': "+{experience}% досвіду, +{drop}% випадіння предметів",
  'buff.gensWeek': "Цього тижня, за перемогу у війні Gens у Вулканусі",
} satisfies Partial<Record<keyof typeof en, string>>;
