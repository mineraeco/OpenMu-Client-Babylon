/** cs text of `versions/shared/ui/windows/inventory`. */

import type en from './en';

export default {
  'inventory.title': 'Inventář',
  'inventory.close': 'Zavřít (I,V)',
  'inventory.repair': 'Opravit (L)',
  'inventory.personalShop': 'Osobní obchod',
  'inventory.extension': 'Rozšířený inventář',
  'inventory.expand': "Koupit rozšíření",
} satisfies Partial<Record<keyof typeof en, string>>;
