/** ca text of `versions/shared/ui/windows/inventory`. */

import type en from './en';

export default {
  'inventory.title': 'Inventari',
  'inventory.close': 'Tanca (I,V)',
  'inventory.repair': 'Repara (L)',
  'inventory.personalShop': 'Botiga personal',
  'inventory.extension': 'Ampliació de l’inventari',
  'inventory.expand': "Compra una ampliació",
} satisfies Partial<Record<keyof typeof en, string>>;
