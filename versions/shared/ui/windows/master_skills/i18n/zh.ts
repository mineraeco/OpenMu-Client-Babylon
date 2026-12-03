/** Chinese text of the `master_skills` window. */

import type en from './en';

export default {
  'master.level': '大师等级',
  'master.available': '可用点数',
  'master.reset': '重置技能',
  'master.resetConfirm': '返还已投入的 {points} 点大师点数以重新分配？',
  'master.spendPoint': '要花费 {points} 点大师点数学习{skill}吗？',
  'master.spendPoints': '要花费 {points} 点大师点数学习{skill}吗？',
  'master.skillFallback': '技能 {number}',
} satisfies Partial<Record<keyof typeof en, string>>;
