/** uk text of `versions/shared/ui/windows/master_skills`. */

import type en from './en';

export default {
  'master.level': 'Майстерний рівень',
  'master.available': 'Вільні очки',
  'master.reset': 'Скинути вміння',
  'master.resetConfirm': 'Повернути витрачені очки майстра ({points}) для повторного розподілу?',
  'master.spendPoint': '{skill}: витратити очки майстра ({points})?',
  'master.spendPoints': '{skill}: витратити очки майстра ({points})?',
  'master.skillFallback': 'Навичка {number}',
} satisfies Partial<Record<keyof typeof en, string>>;
