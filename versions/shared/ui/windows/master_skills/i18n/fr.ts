/** French text of the `master_skills` window. */

import type en from './en';

export default {
  'master.level': 'Niveau de maître',
  'master.available': 'Points disponibles',
  'master.reset': 'Réinitialiser les compétences',
  'master.resetConfirm': 'Récupérer les {points} points de maître investis pour les répartir à nouveau ?',
  'master.spendPoint': 'Dépenser {points} point de master sur {skill} ?',
  'master.spendPoints': 'Dépenser {points} points de master sur {skill} ?',
  'master.skillFallback': 'compétence {number}',
} satisfies Partial<Record<keyof typeof en, string>>;
