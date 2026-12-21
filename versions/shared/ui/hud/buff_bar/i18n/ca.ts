/** ca text of `versions/shared/ui/hud/buff_bar`. */

import type en from './en';

export default {
  'buff.debuff': 'Penalització',
  'buff.remainingSec': '{seconds} s',
  'buff.remainingMin': '{minutes} min {seconds} s',
  'buff.gensName': "Victòria {gens}",
  'buff.gensBonus': "+{experience}% d'experiència, +{drop}% de botí d'objectes",
  'buff.gensWeek': "Aquesta setmana, per guanyar la guerra de Gens a Vulcanus",
} satisfies Partial<Record<keyof typeof en, string>>;
