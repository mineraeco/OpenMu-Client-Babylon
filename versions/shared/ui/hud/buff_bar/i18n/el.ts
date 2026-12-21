/** el text of `versions/shared/ui/hud/buff_bar`. */

import type en from './en';

export default {
  'buff.debuff': 'Εξασθένηση',
  'buff.remainingSec': '{seconds} δευτ.',
  'buff.remainingMin': '{minutes} λεπ. {seconds} δευτ.',
  'buff.gensName': "Νίκη {gens}",
  'buff.gensBonus': "+{experience}% εμπειρία, +{drop}% πτώση αντικειμένων",
  'buff.gensWeek': "Αυτή την εβδομάδα, για τη νίκη στον πόλεμο των Gens στο Vulcanus",
} satisfies Partial<Record<keyof typeof en, string>>;
