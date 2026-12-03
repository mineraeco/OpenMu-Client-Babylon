/** ur text of `versions/shared/ui/windows/master_skills`. */

import type en from './en';

export default {
  'master.level': 'ماسٹر لیول',
  'master.available': 'دستیاب پوائنٹس',
  'master.reset': 'مہارتیں ری سیٹ کریں',
  'master.resetConfirm': 'دوبارہ تقسیم کے لیے خرچ کیے گئے {points} ماسٹر پوائنٹس واپس لیں؟',
  'master.spendPoint': 'سکل {skill} پر {points} ماسٹر پوائنٹ خرچ کریں؟',
  'master.spendPoints': 'سکل {skill} پر {points} ماسٹر پوائنٹس خرچ کریں؟',
  'master.skillFallback': 'سکل {number}',
} satisfies Partial<Record<keyof typeof en, string>>;
