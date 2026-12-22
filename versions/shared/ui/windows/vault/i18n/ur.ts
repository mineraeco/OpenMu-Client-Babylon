/** ur text of `versions/shared/ui/windows/vault`. */

import type en from './en';

export default {
  'vault.depositJewels': "جواہرات منتقل کریں",
  'vault.sort': "صندوق ترتیب دیں",
  'vault.depositJewelsHint': 'سامان کے تمام جواہر تجوری میں منتقل کریں',
  'vault.title': 'تجوری',
  'vault.unlocked': 'کھلی',
  'vault.locked': 'مقفل',
  'vault.fee': 'فیس',
  'vault.deposit': 'Zen جمع کریں',
  'vault.withdraw': 'Zen نکالیں',
  'vault.pin': 'تجوری PIN',
  'vault.tab': "صندوق {tab}",
  'vault.buyTab': "WCoin دکان سے صندوق کا ایک اور ٹیب خریدو",
} satisfies Partial<Record<keyof typeof en, string>>;
