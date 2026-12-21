/** French text of the `buff_bar` HUD element. */

import type en from './en';

export default {
  'buff.debuff': 'Malus',
  'buff.remainingSec': '{seconds} s',
  'buff.remainingMin': '{minutes} min {seconds} s',
  'buff.gensName': "Victoire {gens}",
  'buff.gensBonus': "+{experience} % d'expérience, +{drop} % de butin",
  'buff.gensWeek': "Cette semaine, pour avoir gagné la guerre des Gens à Vulcanus",
} satisfies Partial<Record<keyof typeof en, string>>;
