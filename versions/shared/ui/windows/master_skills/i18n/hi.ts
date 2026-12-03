/** hi text of `versions/shared/ui/windows/master_skills`. */

import type en from './en';

export default {
  'master.level': 'मास्टर स्तर',
  'master.available': 'उपलब्ध अंक',
  'master.reset': 'कौशल रीसेट करें',
  'master.resetConfirm': 'फिर से बाँटने के लिए खर्च किए गए {points} मास्टर अंक वापस लें?',
  'master.spendPoint': '{skill} पर {points} मास्टर पॉइंट खर्च करें?',
  'master.spendPoints': '{skill} पर {points} मास्टर पॉइंट खर्च करें?',
  'master.skillFallback': 'स्किल {number}',
} satisfies Partial<Record<keyof typeof en, string>>;
