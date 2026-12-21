/** fil text of `versions/shared/ui/hud/buff_bar`. */

import type en from './en';

export default {
  'buff.debuff': 'Debuff',
  'buff.remainingSec': '{seconds} seg',
  'buff.remainingMin': '{minutes} min {seconds} seg',
  'buff.gensName': "Tagumpay ng {gens}",
  'buff.gensBonus': "+{experience}% experience, +{drop}% drop ng item",
  'buff.gensWeek': "Ngayong linggo, dahil nanalo sa digmaan ng Gens sa Vulcanus",
} satisfies Partial<Record<keyof typeof en, string>>;
