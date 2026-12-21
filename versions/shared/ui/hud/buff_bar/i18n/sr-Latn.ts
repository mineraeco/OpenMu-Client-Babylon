/** sr-Latn text of `versions/shared/ui/hud/buff_bar`. */

import type en from './en';

export default {
  'buff.debuff': 'Oslabljenje',
  'buff.remainingSec': '{seconds} sek.',
  'buff.remainingMin': '{minutes} min. {seconds} sek.',
  'buff.gensName': "Pobeda {gens}",
  'buff.gensBonus': "+{experience}% iskustva, +{drop}% ispadanja predmeta",
  'buff.gensWeek': "Ove nedelje, za pobedu u ratu Gens u Vulkanusu",
} satisfies Partial<Record<keyof typeof en, string>>;
