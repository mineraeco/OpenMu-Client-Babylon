/** German text of the `minimap` HUD element. */

import type en from './en';

export default {
  'minimap.center': 'Zentrieren',
  'minimap.collapse': "Karte minimieren",
  'minimap.expand': "Karte maximieren",
} satisfies Partial<Record<keyof typeof en, string>>;
