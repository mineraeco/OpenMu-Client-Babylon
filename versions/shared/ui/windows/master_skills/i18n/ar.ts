/** ar text of `versions/shared/ui/windows/master_skills`. */

import type en from './en';

export default {
  'master.level': 'مستوى الماستر',
  'master.available': 'النقاط المتاحة',
  'master.reset': 'إعادة ضبط المهارات',
  'master.resetConfirm': 'هل تريد استعادة نقاط الماستر المستثمرة ({points}) لتوزيعها من جديد؟',
  'master.spendPoint': 'إنفاق {points} نقطة إتقان على {skill}؟',
  'master.spendPoints': 'إنفاق {points} نقطة إتقان على {skill}؟',
  'master.skillFallback': 'المهارة {number}',
} satisfies Partial<Record<keyof typeof en, string>>;
