/** Chinese text of the `minimap` HUD element. */

import type en from './en';

export default {
  'minimap.center': '居中',
  'minimap.collapse': "最小化地图",
  'minimap.expand': "最大化地图",
} satisfies Partial<Record<keyof typeof en, string>>;
