/** Japanese text of the `minimap` HUD element. */

import type en from './en';

export default {
  'minimap.center': '中央に戻す',
  'minimap.collapse': "マップを最小化",
  'minimap.expand': "マップを最大化",
} satisfies Partial<Record<keyof typeof en, string>>;
