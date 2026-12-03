/** Japanese text of the `master_skills` window. */

import type en from './en';

export default {
  'master.level': 'マスターレベル',
  'master.available': '残りポイント',
  'master.reset': 'スキルをリセット',
  'master.resetConfirm': '使用したマスターポイント {points} をすべて戻して振り直しますか？',
  'master.spendPoint': 'マスターポイント {points} を{skill}に使いますか？',
  'master.spendPoints': 'マスターポイント {points} を{skill}に使いますか？',
  'master.skillFallback': 'スキル {number}',
} satisfies Partial<Record<keyof typeof en, string>>;
