/** uk text of `src/modules/party`. */

import type en from './en';

export default {
  'party.cannotReach': "Не вдалося дістатися до гравця {name}. Перевірте, чи він у мережі та чи можете ви перейти на його карту.",
  'party.joined': 'Ви приєдналися до групи.',
} satisfies Partial<Record<keyof typeof en, string>>;
