/** el text of `versions/shared/ui/hud/minimap`. */

import type en from './en';

export default {
  'minimap.center': 'Κεντράρισμα',
  'minimap.collapse': "Ελαχιστοποίηση χάρτη",
  'minimap.expand': "Μεγιστοποίηση χάρτη",
} satisfies Partial<Record<keyof typeof en, string>>;
