/** Polish text of the `inventory` window. */

import type en from './en';

export default {
  'inventory.title': 'Ekwipunek',
  'inventory.close': 'Zamknij (I,V)',
  'inventory.repair': 'Napraw (L)',
  'inventory.personalShop': 'Sklep osobisty',
  'inventory.extension': 'Dodatkowy ekwipunek',
  'inventory.expand': "Kup rozszerzenie",
} satisfies Partial<Record<keyof typeof en, string>>;
