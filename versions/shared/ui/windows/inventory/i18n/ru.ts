/** Russian text of the `inventory` window. */

import type en from './en';

export default {
  'inventory.title': 'Инвентарь',
  'inventory.close': 'Закрыть (I,V)',
  'inventory.repair': 'Починить (L)',
  'inventory.personalShop': 'Личный магазин',
  'inventory.extension': 'Дополнительный инвентарь',
  'inventory.expand': "Купить расширение",
} satisfies Partial<Record<keyof typeof en, string>>;
