/** sr-Latn text of `versions/shared/ui/windows/master_skills`. */

import type en from './en';

export default {
  'master.level': 'Majstorski nivo',
  'master.available': 'Dostupni poeni',
  'master.reset': 'Poništi veštine',
  'master.resetConfirm': 'Vratiti uložene majstorske poene ({points}) za ponovnu raspodelu?',
  'master.spendPoint': 'Uložiti Master poene ({points}) u veštinu {skill}?',
  'master.spendPoints': 'Uložiti Master poene ({points}) u veštinu {skill}?',
  'master.skillFallback': 'br. {number}',
} satisfies Partial<Record<keyof typeof en, string>>;
