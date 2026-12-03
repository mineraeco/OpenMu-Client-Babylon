/** hu text of `versions/shared/ui/windows/inventory`. */

import type en from './en';

export default {
  'inventory.title': 'Leltár',
  'inventory.close': 'Bezárás (I,V)',
  'inventory.repair': 'Javítás (L)',
  'inventory.personalShop': 'Saját bolt',
  'inventory.extension': 'Kiegészítő táska',
  'inventory.expand': "Bővítés vásárlása",
} satisfies Partial<Record<keyof typeof en, string>>;
