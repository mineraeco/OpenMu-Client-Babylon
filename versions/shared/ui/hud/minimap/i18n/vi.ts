/** Vietnamese text of the `minimap` HUD element. */

import type en from './en';

export default {
  'minimap.center': 'Căn giữa',
  'minimap.collapse': "Thu nhỏ bản đồ",
  'minimap.expand': "Phóng to bản đồ",
} satisfies Partial<Record<keyof typeof en, string>>;
