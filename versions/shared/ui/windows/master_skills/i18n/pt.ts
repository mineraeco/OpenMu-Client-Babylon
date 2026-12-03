/** Portuguese text of the `master_skills` window. */

import type en from './en';

export default {
  'master.level': 'Nível de mestre',
  'master.available': 'Pontos disponíveis',
  'master.reset': 'Redefinir habilidades',
  'master.resetConfirm': 'Devolver os {points} pontos de mestre investidos para distribuir novamente?',
  'master.spendPoint': 'Gastar {points} ponto de master em {skill}?',
  'master.spendPoints': 'Gastar {points} pontos de master em {skill}?',
  'master.skillFallback': 'habilidade {number}',
} satisfies Partial<Record<keyof typeof en, string>>;
