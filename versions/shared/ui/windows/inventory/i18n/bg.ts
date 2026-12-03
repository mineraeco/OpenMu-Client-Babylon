/** Bulgarian text of the `inventory` window. */

import type en from './en';

export default {
  'inventory.title': 'Раница',
  'inventory.close': 'Затвори (I,V)',
  'inventory.repair': 'Поправи (L)',
  'inventory.personalShop': 'Личен магазин',
  'inventory.extension': 'Допълнителен инвентар',
  'inventory.expand': "Купи разширение",
} satisfies Partial<Record<keyof typeof en, string>>;
