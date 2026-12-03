/** Bulgarian text of the `master_skills` window. */

import type en from './en';

export default {
  'master.level': 'Майсторско ниво',
  'master.available': 'Свободни точки',
  'master.reset': 'Нулиране на уменията',
  'master.resetConfirm': 'Да се върнат ли вложените майсторски точки ({points}) за ново разпределение?',
  'master.spendPoint': 'Да похарчиш ли {points} master точка за {skill}?',
  'master.spendPoints': 'Да похарчиш ли {points} master точки за {skill}?',
  'master.skillFallback': 'умение {number}',
} satisfies Partial<Record<keyof typeof en, string>>;
