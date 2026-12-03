/** Russian text of the `master_skills` window. */

import type en from './en';

export default {
  'master.level': 'Мастерский уровень',
  'master.available': 'Свободные очки',
  'master.reset': 'Сбросить умения',
  'master.resetConfirm': 'Вернуть вложенные очки мастера ({points}) для повторного распределения?',
  'master.spendPoint': 'Потратить {points} master-очко на {skill}?',
  'master.spendPoints': 'Потратить {points} master-очков на {skill}?',
  'master.skillFallback': 'умение {number}',
} satisfies Partial<Record<keyof typeof en, string>>;
