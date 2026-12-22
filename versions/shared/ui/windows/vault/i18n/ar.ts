/** ar text of `versions/shared/ui/windows/vault`. */

import type en from './en';

export default {
  'vault.depositJewels': "نقل الجواهر",
  'vault.sort': "ترتيب الصندوق",
  'vault.depositJewelsHint': 'نقل كل الجواهر من الحقيبة إلى الخزنة',
  'vault.title': 'الخزنة',
  'vault.unlocked': 'مفتوحة',
  'vault.locked': 'مقفلة',
  'vault.fee': 'الرسوم',
  'vault.deposit': 'إيداع Zen',
  'vault.withdraw': 'سحب Zen',
  'vault.pin': 'رمز الخزنة',
  'vault.tab': "الصندوق {tab}",
  'vault.buyTab': "اشترِ تبويب صندوق آخر من متجر WCoin",
} satisfies Partial<Record<keyof typeof en, string>>;
