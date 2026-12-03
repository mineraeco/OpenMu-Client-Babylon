/** ar text of `versions/shared/ui/hud/chat`. */

import type en from './en';

export default {
  'chat.channel': 'القناة',
  'chat.global': 'عام',
  'chat.optimized': 'الوضع المحسّن (إخفاء الرسائل)',
  'chat.normal': 'عادي',
  'chat.gens': 'Gens',
  'chat.blockWhisper': 'حظر الهمس',
  'chat.system': 'رسائل النظام',
  'chat.minimize': 'تصغير الدردشة',
  'chat.expand': 'توسيع الدردشة',
  'chat.log': 'سجل الدردشة',
  'chat.frame': 'الإطار',
  'chat.size': 'الحجم',
  'chat.alpha': 'الشفافية',
  'chat.whisperOff': 'الهمس متوقف (F3)',
  'chat.emoji.button': 'الرموز التعبيرية',
  'chat.emoji.recent': 'المستخدمة مؤخرا',
  'chat.latest': 'العودة إلى أحدث الرسائل',
} satisfies Partial<Record<keyof typeof en, string>>;
