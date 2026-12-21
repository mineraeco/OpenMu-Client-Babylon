/** Romanian text of the `buff_bar` HUD element. */

import type en from './en';

export default {
  'buff.debuff': 'Penalizare',
  'buff.remainingSec': '{seconds} s',
  'buff.remainingMin': '{minutes} min {seconds} s',
  'buff.gensName': "Victorie {gens}",
  'buff.gensBonus': "+{experience}% experiență, +{drop}% obiecte căzute",
  'buff.gensWeek': "Săptămâna aceasta, pentru victoria în războiul Gens din Vulcanus",
} satisfies Partial<Record<keyof typeof en, string>>;
