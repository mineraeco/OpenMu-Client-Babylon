/** ca text of `versions/shared/ui/windows/master_skills`. */

import type en from './en';

export default {
  'master.level': 'Nivell de mestre',
  'master.available': 'Punts disponibles',
  'master.reset': 'Restableix les habilitats',
  'master.resetConfirm': 'Vols recuperar els {points} punts de mestre invertits per tornar-los a repartir?',
  'master.spendPoint': 'Vols gastar {points} punt mestre en {skill}?',
  'master.spendPoints': 'Vols gastar {points} punts mestres en {skill}?',
  'master.skillFallback': 'habilitat {number}',
} satisfies Partial<Record<keyof typeof en, string>>;
