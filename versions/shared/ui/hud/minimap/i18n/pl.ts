/** Polish text of the `minimap` HUD element. */

import type en from './en';

export default {
  'minimap.center': 'Wyśrodkuj',
  'minimap.collapse': "Zminimalizuj mapę",
  'minimap.expand': "Zmaksymalizuj mapę",
} satisfies Partial<Record<keyof typeof en, string>>;
