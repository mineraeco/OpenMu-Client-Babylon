/** eu text of `versions/shared/ui/hud/buff_bar`. */

import type en from './en';

export default {
  'buff.debuff': 'Ahulgarria',
  'buff.remainingSec': '{seconds} s',
  'buff.remainingMin': '{minutes} min {seconds} s',
  'buff.gensName': "{gens} garaipena",
  'buff.gensBonus': "+%{experience} esperientzia, +%{drop} objektu-saria",
  'buff.gensWeek': "Aste honetan, Vulcanuseko Gens gerra irabazteagatik",
} satisfies Partial<Record<keyof typeof en, string>>;
