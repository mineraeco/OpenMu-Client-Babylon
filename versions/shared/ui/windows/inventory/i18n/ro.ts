/** Romanian text of the `inventory` window. */

import type en from './en';

export default {
  'inventory.title': 'Inventar',
  'inventory.close': 'Închide (I,V)',
  'inventory.repair': 'Repară (L)',
  'inventory.personalShop': 'Magazin personal',
  'inventory.extension': 'Inventar suplimentar',
  'inventory.expand': "Cumpără extindere",
} satisfies Partial<Record<keyof typeof en, string>>;
