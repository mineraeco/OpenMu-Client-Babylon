/** Vietnamese text of the `party` window. */

import type en from './en';

export default {
  'party.online': "Trực tuyến",
  'party.go': "Đi",
  'party.goTo': "Đi đến chỗ {name}",
  'party.recruit': "Mở AutoParty",
  'party.guildOnly': "Chỉ thành viên bang",
  'party.openGroups': "Nhóm đang tuyển",
  'party.noOpenGroups': "Không có nhóm đang tuyển trên kênh này.",
  'party.transfer': "Chuyển trưởng nhóm cho {name}?",
  'party.unavailable': "Nhóm đã thay đổi hoặc không thể thực hiện thao tác.",
  'party.title': 'Tổ đội',
  'party.leader': 'Đội trưởng',
  'party.leave': 'Rời tổ đội',
  'party.kick': 'Mời {name} ra',
  'party.nearby': 'Người chơi gần đây',
  'party.nearbyEmpty': 'Đứng cạnh một người chơi để mời.',
  'party.tradeWith': 'Giao dịch với {name}',
  'party.notInParty': 'Không ở trong tổ đội.',
  'party.invite': 'Mời',
  'party.shop': 'Cửa hàng',
} satisfies Partial<Record<keyof typeof en, string>>;
