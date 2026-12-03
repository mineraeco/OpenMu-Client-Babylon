/** id text of `versions/shared/ui/windows/master_skills`. */

import type en from './en';

export default {
  'master.level': 'Level master',
  'master.available': 'Poin tersedia',
  'master.reset': 'Atur ulang skill',
  'master.resetConfirm': 'Kembalikan {points} poin master yang telah digunakan agar bisa dibagikan lagi?',
  'master.spendPoint': 'Pakai {points} poin Master untuk {skill}?',
  'master.spendPoints': 'Pakai {points} poin Master untuk {skill}?',
  'master.skillFallback': 'skill {number}',
} satisfies Partial<Record<keyof typeof en, string>>;
