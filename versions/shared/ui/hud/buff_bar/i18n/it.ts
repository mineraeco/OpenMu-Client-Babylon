/** Italian text of the `buff_bar` HUD element. */

import type en from './en';

export default {
  'buff.debuff': 'Malus',
  'buff.remainingSec': '{seconds} s',
  'buff.remainingMin': '{minutes} min {seconds} s',
  'buff.gensName': "Vittoria {gens}",
  'buff.gensBonus': "+{experience}% di esperienza, +{drop}% di drop oggetti",
  'buff.gensWeek': "Questa settimana, per aver vinto la guerra delle Gens a Vulcanus",
} satisfies Partial<Record<keyof typeof en, string>>;
