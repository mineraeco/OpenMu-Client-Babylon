/** id text of `versions/shared/ui/hud/buff_bar`. */

import type en from './en';

export default {
  'buff.debuff': 'Debuff',
  'buff.remainingSec': '{seconds} dtk',
  'buff.remainingMin': '{minutes} mnt {seconds} dtk',
  'buff.gensName': "Kemenangan {gens}",
  'buff.gensBonus': "+{experience}% pengalaman, +{drop}% drop item",
  'buff.gensWeek': "Minggu ini, karena memenangkan perang Gens di Vulcanus",
} satisfies Partial<Record<keyof typeof en, string>>;
