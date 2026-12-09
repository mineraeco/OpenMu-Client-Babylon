/** Korean text of the `minimap` HUD element. */

import type en from './en';

export default {
  'minimap.center': '가운데로',
  'minimap.collapse': "지도 최소화",
  'minimap.expand': "지도 최대화",
} satisfies Partial<Record<keyof typeof en, string>>;
