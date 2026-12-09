/** cs text of `versions/shared/ui/hud/minimap`. */

import type en from './en';

export default {
  'minimap.center': 'Vystředit',
  'minimap.collapse': "Minimalizovat mapu",
  'minimap.expand': "Maximalizovat mapu",
} satisfies Partial<Record<keyof typeof en, string>>;
