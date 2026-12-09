/** Portuguese text of the `minimap` HUD element. */

import type en from './en';

export default {
  'minimap.center': 'Centrar',
  'minimap.collapse': "Minimizar mapa",
  'minimap.expand': "Maximizar mapa",
} satisfies Partial<Record<keyof typeof en, string>>;
