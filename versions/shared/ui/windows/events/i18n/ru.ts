/** Russian text of the `events` window. */

import type en from './en';

export default {
  'goldenArcher.title': 'Golden Archer',
  'goldenArcher.intro1': 'Принеси мне свои Rena',
  'goldenArcher.intro2': 'и я их зарегистрирую.',
  'goldenArcher.intro3': 'Упорство вознаграждается.',
  'goldenArcher.renaLabel': 'Rena в инвентаре',
  'goldenArcher.registeredLabel': 'Зарегистрированные Rena',
  'goldenArcher.register': 'Зарегистрировать',
  'entryStatus.open': "Открыто",
  'entryStatus.busy': "Внутри группа",
  'entryStatus.running': "Идёт",
  'entryStatus.opensIn': "Откроется через {time}",
} satisfies Partial<Record<keyof typeof en, string>>;
