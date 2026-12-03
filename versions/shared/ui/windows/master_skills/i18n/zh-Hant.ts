/** zh-Hant text of `versions/shared/ui/windows/master_skills`. */

import type en from './en';

export default {
  'master.level': '大師等級',
  'master.available': '可用點數',
  'master.reset': '重設技能',
  'master.resetConfirm': '退還已投入的 {points} 點大師點數以重新分配？',
  'master.spendPoint': '要花費{points}大師點數在{skill}上嗎？',
  'master.spendPoints': '要花費{points}大師點數在{skill}上嗎？',
  'master.skillFallback': '技能{number}',
} satisfies Partial<Record<keyof typeof en, string>>;
