/** Russian text of the `buff_bar` HUD element. */

import type en from './en';

export default {
  'buff.debuff': 'Ослабление',
  'buff.remainingSec': '{seconds} с',
  'buff.remainingMin': '{minutes} мин {seconds} с',
  'buff.gensName': "Победа {gens}",
  'buff.gensBonus': "+{experience}% опыта, +{drop}% выпадения предметов",
  'buff.gensWeek': "На этой неделе, за победу в войне Gens в Вулканусе",
} satisfies Partial<Record<keyof typeof en, string>>;
