/** ar text of `versions/shared/ui/windows/events`. */

import type en from './en';

export default {
  'goldenArcher.title': 'الرامي الذهبي',
  'goldenArcher.intro1': 'أحضر لي ما لديك من Rena',
  'goldenArcher.intro2': 'وسأسجلها لك.',
  'goldenArcher.intro3': 'المكافآت بانتظار المجتهدين.',
  'goldenArcher.renaLabel': 'Rena في الحقيبة',
  'goldenArcher.registeredLabel': 'Rena المسجلة',
  'goldenArcher.register': 'تسجيل',
  'entryStatus.open': "مفتوح الآن",
  'entryStatus.busy': "يوجد فريق في الداخل",
  'entryStatus.running': "جارٍ",
  'entryStatus.opensIn': "يفتح بعد {time}",
} satisfies Partial<Record<keyof typeof en, string>>;
