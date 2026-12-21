/** tr text of `versions/shared/ui/hud/buff_bar`. */

import type en from './en';

export default {
  'buff.debuff': 'Zayıflatma',
  'buff.remainingSec': '{seconds} sn',
  'buff.remainingMin': '{minutes} dk {seconds} sn',
  'buff.gensName': "{gens} zaferi",
  'buff.gensBonus': "+%{experience} deneyim, +%{drop} eşya düşürme",
  'buff.gensWeek': "Bu hafta, Vulcanus'taki Gens savaşını kazandığın için",
} satisfies Partial<Record<keyof typeof en, string>>;
