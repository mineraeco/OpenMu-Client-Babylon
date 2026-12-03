/** uk text of `versions/shared/ui/windows/inventory`. */

import type en from './en';

export default {
  'inventory.title': 'Інвентар',
  'inventory.close': 'Закрити (I,V)',
  'inventory.repair': 'Полагодити (L)',
  'inventory.personalShop': 'Особиста крамниця',
  'inventory.extension': 'Додатковий інвентар',
  'inventory.expand': "Купити розширення",
} satisfies Partial<Record<keyof typeof en, string>>;
