/** hu text of `versions/shared/ui/windows/master_skills`. */

import type en from './en';

export default {
  'master.level': 'Mesterszint',
  'master.available': 'Szabad pontok',
  'master.reset': 'Képességek visszaállítása',
  'master.resetConfirm': 'Visszakéred az elköltött mesterpontokat ({points}), hogy újra eloszthasd őket?',
  'master.spendPoint': 'Elköltesz {points} mesterpontot erre: {skill}?',
  'master.spendPoints': 'Elköltesz {points} mesterpontot erre: {skill}?',
  'master.skillFallback': '{number}. képesség',
} satisfies Partial<Record<keyof typeof en, string>>;
