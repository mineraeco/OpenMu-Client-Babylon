/** Polish text of the `master_skills` window. */

import type en from './en';

export default {
  'master.level': 'Poziom mistrzowski',
  'master.available': 'Dostępne punkty',
  'master.reset': 'Zresetuj umiejętności',
  'master.resetConfirm': 'Odzyskać wydane punkty mistrzowskie ({points}) do ponownego przydzielenia?',
  'master.spendPoint': 'Wydać punkty master ({points}) na {skill}?',
  'master.spendPoints': 'Wydać punkty master ({points}) na {skill}?',
  'master.skillFallback': 'umiejętność {number}',
} satisfies Partial<Record<keyof typeof en, string>>;
