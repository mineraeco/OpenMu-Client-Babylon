/** Vietnamese text of the `inventory` window. */

import type en from './en';

export default {
  'inventory.title': 'Hành trang',
  'inventory.close': 'Đóng (I,V)',
  'inventory.repair': 'Sửa đồ (L)',
  'inventory.personalShop': 'Cửa hàng cá nhân',
  'inventory.extension': 'Túi đồ mở rộng',
  'inventory.expand': "Mua mở rộng",
} satisfies Partial<Record<keyof typeof en, string>>;
