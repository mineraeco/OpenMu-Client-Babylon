/** fa text of `versions/shared/ui/windows/master_skills`. */

import type en from './en';

export default {
  'master.level': 'سطح استادی',
  'master.available': 'امتیازهای در دسترس',
  'master.reset': 'بازنشانی مهارت‌ها',
  'master.resetConfirm': 'آیا {points} امتیاز استادی خرج‌شده برای توزیع دوباره بازگردانده شود؟',
  'master.spendPoint': '{points} امتیاز استادی برای {skill} خرج شود؟',
  'master.spendPoints': '{points} امتیاز استادی برای {skill} خرج شود؟',
  'master.skillFallback': 'مهارت {number}',
} satisfies Partial<Record<keyof typeof en, string>>;
