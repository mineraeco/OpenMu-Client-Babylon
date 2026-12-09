/** French text of the `minimap` HUD element. */

import type en from './en';

export default {
  'minimap.center': 'Centrer',
  'minimap.collapse': "Réduire la carte",
  'minimap.expand': "Agrandir la carte",
} satisfies Partial<Record<keyof typeof en, string>>;
