/** Romanian text of the `minimap` HUD element. */

import type en from './en';

export default {
  'minimap.center': 'Centrează',
  'minimap.collapse': "Minimizează harta",
  'minimap.expand': "Maximizează harta",
} satisfies Partial<Record<keyof typeof en, string>>;
