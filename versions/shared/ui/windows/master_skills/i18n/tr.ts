/** tr text of `versions/shared/ui/windows/master_skills`. */

import type en from './en';

export default {
  'master.level': 'Ustalık seviyesi',
  'master.available': 'Kullanılabilir puanlar',
  'master.reset': 'Yetenekleri sıfırla',
  'master.resetConfirm': 'Harcanan {points} ustalık puanı yeniden dağıtılmak üzere geri alınsın mı?',
  'master.spendPoint': '{skill} için {points} Master puanı harcansın mı?',
  'master.spendPoints': '{skill} için {points} Master puanı harcansın mı?',
  'master.skillFallback': 'yetenek {number}',
} satisfies Partial<Record<keyof typeof en, string>>;
