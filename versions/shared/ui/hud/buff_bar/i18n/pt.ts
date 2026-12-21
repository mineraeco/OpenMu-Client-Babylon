/** Portuguese text of the `buff_bar` HUD element. */

import type en from './en';

export default {
  'buff.debuff': 'Penalidade',
  'buff.remainingSec': '{seconds} s',
  'buff.remainingMin': '{minutes} min {seconds} s',
  'buff.gensName': "Vitória {gens}",
  'buff.gensBonus': "+{experience}% de experiência, +{drop}% de drop de itens",
  'buff.gensWeek': "Nesta semana, por vencer a guerra de Gens em Vulcanus",
} satisfies Partial<Record<keyof typeof en, string>>;
