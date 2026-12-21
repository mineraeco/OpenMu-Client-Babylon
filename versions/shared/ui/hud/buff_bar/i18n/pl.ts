/** Polish text of the `buff_bar` HUD element. */

import type en from './en';

export default {
  'buff.debuff': 'Osłabienie',
  'buff.remainingSec': '{seconds} s',
  'buff.remainingMin': '{minutes} min {seconds} s',
  'buff.gensName': "Zwycięstwo {gens}",
  'buff.gensBonus': "+{experience}% doświadczenia, +{drop}% dropu przedmiotów",
  'buff.gensWeek': "W tym tygodniu, za wygraną wojnę Gens w Vulcanus",
} satisfies Partial<Record<keyof typeof en, string>>;
