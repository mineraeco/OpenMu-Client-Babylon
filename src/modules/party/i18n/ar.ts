/** ar text of `src/modules/party`. */

import type en from './en';

export default {
  'party.cannotReach': "تعذّر الوصول إلى {name}. تحقق من اتصاله وإمكانية الانتقال إلى خريطته.",
  'party.joined': 'انضممت إلى الفريق.',
} satisfies Partial<Record<keyof typeof en, string>>;
