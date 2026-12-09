/** Bulgarian text of the `minimap` HUD element. */

import type en from './en';

export default {
  'minimap.center': 'Центрирай',
  'minimap.collapse': "Минимизирай картата",
  'minimap.expand': "Увеличи картата",
} satisfies Partial<Record<keyof typeof en, string>>;
