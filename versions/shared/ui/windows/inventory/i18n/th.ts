/** Thai text of the `inventory` window. */

import type en from './en';

export default {
  'inventory.title': 'กระเป๋า',
  'inventory.close': 'ปิด (I, V)',
  'inventory.repair': 'ซ่อม (L)',
  'inventory.personalShop': 'ร้านค้าส่วนตัว',
  'inventory.extension': 'ช่องเก็บของเสริม',
  'inventory.expand': "ซื้อพื้นที่เพิ่ม",
} satisfies Partial<Record<keyof typeof en, string>>;
