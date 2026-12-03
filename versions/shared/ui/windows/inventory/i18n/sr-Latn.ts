/** sr-Latn text of `versions/shared/ui/windows/inventory`. */

import type en from './en';

export default {
  'inventory.title': 'Inventar',
  'inventory.close': 'Zatvori (I,V)',
  'inventory.repair': 'Popravi (L)',
  'inventory.personalShop': 'Lična prodavnica',
  'inventory.extension': 'Dodatni inventar',
  'inventory.expand': "Kupi proširenje",
} satisfies Partial<Record<keyof typeof en, string>>;
