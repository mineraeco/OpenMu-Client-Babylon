/** cs text of `versions/shared/ui/windows/master_skills`. */

import type en from './en';

export default {
  'master.level': 'Mistrovská úroveň',
  'master.available': 'Volné body',
  'master.reset': 'Obnovit dovednosti',
  'master.resetConfirm': 'Vrátit investované mistrovské body ({points}) k novému rozdělení?',
  'master.spendPoint': 'Utratit mistrovské body ({points}) za: {skill}?',
  'master.spendPoints': 'Utratit mistrovské body ({points}) za: {skill}?',
  'master.skillFallback': 'dovednost {number}',
} satisfies Partial<Record<keyof typeof en, string>>;
