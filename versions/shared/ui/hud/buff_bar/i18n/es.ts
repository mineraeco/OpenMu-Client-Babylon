/** Spanish text of the `buff_bar` HUD element. */

import type en from './en';

export default {
  'buff.debuff': 'Penalización',
  'buff.remainingSec': '{seconds} s',
  'buff.remainingMin': '{minutes} min {seconds} s',
  'buff.gensName': "Victoria {gens}",
  'buff.gensBonus': "+{experience}% de experiencia, +{drop}% de caída de objetos",
  'buff.gensWeek': "Esta semana, por ganar la guerra de Gens en Vulcanus",
} satisfies Partial<Record<keyof typeof en, string>>;
