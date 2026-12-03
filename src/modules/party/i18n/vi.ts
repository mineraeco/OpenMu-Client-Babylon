/** Vietnamese text of the `party` module. */

import type en from './en';

export default {
  'party.cannotReach': "Không thể đến chỗ {name}. Hãy kiểm tra xem thành viên có trực tuyến và bạn có thể di chuyển tới bản đồ đó hay không.",
  'party.joined': 'Bạn đã vào tổ đội.',
} satisfies Partial<Record<keyof typeof en, string>>;
