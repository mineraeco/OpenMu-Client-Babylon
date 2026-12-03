/** el text of `versions/shared/ui/windows/master_skills`. */

import type en from './en';

export default {
  'master.level': 'Επίπεδο Master',
  'master.available': 'Διαθέσιμοι πόντοι',
  'master.reset': 'Επαναφορά δεξιοτήτων',
  'master.resetConfirm': 'Να επιστραφούν οι {points} πόντοι Master που επενδύθηκαν για νέα κατανομή;',
  'master.spendPoint': 'Χρήση πόντων Master ({points}) για: {skill};',
  'master.spendPoints': 'Χρήση πόντων Master ({points}) για: {skill};',
  'master.skillFallback': 'δεξιότητα {number}',
} satisfies Partial<Record<keyof typeof en, string>>;
