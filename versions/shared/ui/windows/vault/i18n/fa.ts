/** fa text of `versions/shared/ui/windows/vault`. */

import type en from './en';

export default {
  'vault.depositJewels': "انتقال جواهرات",
  'vault.sort': "مرتب کردن صندوق",
  'vault.depositJewelsHint': 'انتقال همه جواهرها از کوله‌پشتی به انبار',
  'vault.title': 'انبار',
  'vault.unlocked': 'باز',
  'vault.locked': 'قفل',
  'vault.fee': 'هزینه',
  'vault.deposit': 'سپردن Zen',
  'vault.withdraw': 'برداشت Zen',
  'vault.pin': 'رمز انبار',
  'vault.tab': "صندوق {tab}",
  'vault.buyTab': "یک زبانهٔ دیگر صندوق را از فروشگاه WCoin بخر",
} satisfies Partial<Record<keyof typeof en, string>>;
