/** Vietnamese text of the `vault` window. */

import type en from './en';

export default {
  'vault.depositJewels': "Chuyển ngọc",
  'vault.sort': "Sắp xếp rương",
  'vault.depositJewelsHint': 'Chuyển mọi viên ngọc từ hành trang vào nhà kho',
  'vault.title': 'Nhà kho',
  'vault.unlocked': 'Đã mở khóa',
  'vault.locked': 'Đã khóa',
  'vault.fee': 'Phí',
  'vault.deposit': 'Gửi Zen',
  'vault.withdraw': 'Rút Zen',
  'vault.pin': 'Mã PIN nhà kho',
  'vault.tab': "Rương {tab}",
  'vault.buyTab': "Mua thêm một thẻ rương ở cửa hàng WCoin",
} satisfies Partial<Record<keyof typeof en, string>>;
