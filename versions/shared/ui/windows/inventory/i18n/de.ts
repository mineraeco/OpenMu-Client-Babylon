/** German text of the `inventory` window. */

import type en from './en';

export default {
  'inventory.title': 'Inventar',
  'inventory.close': 'Schließen (I,V)',
  'inventory.repair': 'Reparieren (L)',
  'inventory.personalShop': 'Eigener Laden',
  'inventory.extension': 'Inventarerweiterung',
  'inventory.expand': "Erweiterung kaufen",
} satisfies Partial<Record<keyof typeof en, string>>;
