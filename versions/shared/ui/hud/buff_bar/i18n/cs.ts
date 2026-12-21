/** cs text of `versions/shared/ui/hud/buff_bar`. */

import type en from './en';

export default {
  'buff.debuff': 'Oslabení',
  'buff.remainingSec': '{seconds} s',
  'buff.remainingMin': '{minutes} min {seconds} s',
  'buff.gensName': "Vítězství {gens}",
  'buff.gensBonus': "+{experience} % zkušeností, +{drop} % padání předmětů",
  'buff.gensWeek': "Tento týden, za vítězství ve válce Gens ve Vulcanu",
} satisfies Partial<Record<keyof typeof en, string>>;
