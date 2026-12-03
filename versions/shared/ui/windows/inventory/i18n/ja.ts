/** Japanese text of the `inventory` window. */

import type en from './en';

export default {
  'inventory.title': 'インベントリ',
  'inventory.close': '閉じる（I、V）',
  'inventory.repair': '修理（L）',
  'inventory.personalShop': '個人商店',
  'inventory.extension': '拡張インベントリ',
  'inventory.expand': "拡張を購入",
} satisfies Partial<Record<keyof typeof en, string>>;
