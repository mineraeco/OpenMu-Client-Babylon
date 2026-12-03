/** fil text of `versions/shared/ui/windows/master_skills`. */

import type en from './en';

export default {
  'master.level': 'Antas ng Master',
  'master.available': 'Magagamit na puntos',
  'master.reset': 'I-reset ang mga skill',
  'master.resetConfirm': 'Bawiin ang {points} nagamit na Master Point upang maipamahagi muli?',
  'master.spendPoint': 'Gugulin ang {points} master point sa {skill}?',
  'master.spendPoints': 'Gugulin ang {points} master point sa {skill}?',
  'master.skillFallback': 'skill {number}',
} satisfies Partial<Record<keyof typeof en, string>>;
