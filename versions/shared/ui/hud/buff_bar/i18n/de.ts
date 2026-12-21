/** German text of the `buff_bar` HUD element. */

import type en from './en';

export default {
  'buff.debuff': 'Schwächung',
  'buff.remainingSec': '{seconds} s',
  'buff.remainingMin': '{minutes} min {seconds} s',
  'buff.gensName': "Sieg {gens}",
  'buff.gensBonus': "+{experience} % Erfahrung, +{drop} % Gegenstandsdrop",
  'buff.gensWeek': "Diese Woche, für den Sieg im Gens-Krieg in Vulcanus",
} satisfies Partial<Record<keyof typeof en, string>>;
