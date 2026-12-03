/** Spanish text of the `master_skills` window. */

import type en from './en';

export default {
  'master.level': 'Nivel maestro',
  'master.available': 'Puntos disponibles',
  'master.reset': 'Restablecer habilidades',
  'master.resetConfirm': '¿Recuperar los {points} puntos de maestro invertidos para volver a repartirlos?',
  'master.spendPoint': '¿Gastar {points} punto de master en {skill}?',
  'master.spendPoints': '¿Gastar {points} puntos de master en {skill}?',
  'master.skillFallback': 'habilidad {number}',
} satisfies Partial<Record<keyof typeof en, string>>;
