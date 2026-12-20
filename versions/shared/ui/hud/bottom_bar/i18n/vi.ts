/** Vietnamese text of the `bottom_bar` HUD element. */

import type en from './en';

export default {
  'bottomBar.itemShop': 'Cửa hàng vật phẩm',
  'bottomBar.characterInfo': 'Thông tin nhân vật',
  'bottomBar.inventory': 'Hành trang',
  'bottomBar.friendList': 'Danh sách bạn bè',
  'bottomBar.menu': 'Menu',
  'bottomBar.noSkill': 'Không có kỹ năng (chuột phải = tấn công)',
  'bottomBar.emptySlot': '[{key}] trống',
  'bottomBar.itemSlot': '{name} [{key}]',
  'bottomBar.skillHint': ' - nhấp: danh sách kỹ năng, chuột phải: đánh thường',
  'bottomBar.pickSkill': '[{key}] trống - nhấp để chọn kỹ năng',
  'bottomBar.boundSlot': '{name} [{key}] - chuột phải để đổi',
  'bottomBar.clearSlot': 'Để trống ô [{key}]',
  'bottomBar.pet.normal': 'Thg',
  'bottomBar.pet.random': 'NgN',
  'bottomBar.pet.owner': 'Chủ',
  'bottomBar.pet.target': 'MT',
  'bottomBar.pet.title': 'Lệnh của quạ',
  'bottomBar.pet.current': 'Quạ đang ở chế độ này',
  'bottomBar.pet.needTarget': 'Hãy chọn mục tiêu cho quạ trước',
  'bottomBar.summon.title': 'Lệnh triệu hồi',
  'bottomBar.summon.current': 'Triệu hồi đang ở chế độ này',
  'bottomBar.summon.needTarget': 'Hãy chọn mục tiêu cho triệu hồi trước',
  'bottomBar.summon.normalTip': 'Thường: triệu hồi ở cạnh bạn và không tấn công',
  'bottomBar.summon.randomTip': 'Ngẫu nhiên: tấn công mọi thứ ở gần',
  'bottomBar.summon.ownerTip': 'Chủ: tấn công thứ bạn tấn công',
  'bottomBar.summon.targetTip': 'Mục tiêu: tấn công mục tiêu hiện tại của bạn đến khi nó chết',
  'exp.title': 'Kinh nghiệm',
} satisfies Partial<Record<keyof typeof en, string>>;
