/** fa text of `src/modules/party`. */

import type en from './en';

export default {
  'party.cannotReach': "دسترسی به {name} ممکن نیست. بررسی کنید که بازیکن آنلاین باشد و بتوانید به نقشهٔ او بروید.",
  'party.joined': 'به گروه پیوستید.',
} satisfies Partial<Record<keyof typeof en, string>>;
