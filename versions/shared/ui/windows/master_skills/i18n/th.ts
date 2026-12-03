/** Thai text of the `master_skills` window. */

import type en from './en';

export default {
  'master.level': 'ระดับมาสเตอร์',
  'master.available': 'แต้มที่ใช้ได้',
  'master.reset': 'รีเซ็ตสกิล',
  'master.resetConfirm': 'คืนแต้มมาสเตอร์ที่ใช้ไป {points} แต้มเพื่อจัดสรรใหม่หรือไม่?',
  'master.spendPoint': 'ใช้แต้มมาสเตอร์ {points} แต้มกับ {skill} ไหม',
  'master.spendPoints': 'ใช้แต้มมาสเตอร์ {points} แต้มกับ {skill} ไหม',
  'master.skillFallback': 'สกิล {number}',
} satisfies Partial<Record<keyof typeof en, string>>;
