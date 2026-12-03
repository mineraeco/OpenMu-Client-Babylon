/** Vietnamese text of the `master_skills` window. */

import type en from './en';

export default {
  'master.level': 'Cấp Master',
  'master.available': 'Điểm hiện có',
  'master.reset': 'Đặt lại kỹ năng',
  'master.resetConfirm': 'Hoàn lại {points} điểm Master đã dùng để phân bổ lại?',
  'master.spendPoint': 'Dùng {points} điểm master cho {skill}?',
  'master.spendPoints': 'Dùng {points} điểm master cho {skill}?',
  'master.skillFallback': 'kỹ năng {number}',
} satisfies Partial<Record<keyof typeof en, string>>;
