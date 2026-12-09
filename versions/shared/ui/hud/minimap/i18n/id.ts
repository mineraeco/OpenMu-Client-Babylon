/** id text of `versions/shared/ui/hud/minimap`. */

import type en from './en';

export default {
  'minimap.center': 'Tengahkan',
  'minimap.collapse': "Perkecil peta",
  'minimap.expand': "Perbesar peta",
} satisfies Partial<Record<keyof typeof en, string>>;
