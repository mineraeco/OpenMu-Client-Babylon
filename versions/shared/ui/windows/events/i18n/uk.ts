/** uk text of `versions/shared/ui/windows/events`. */

import type en from './en';

export default {
  'goldenArcher.title': 'Золотий лучник',
  'goldenArcher.intro1': 'Принесіть мені ваші Rena,',
  'goldenArcher.intro2': 'і я їх зареєструю.',
  'goldenArcher.intro3': 'Старанних чекає нагорода.',
  'goldenArcher.renaLabel': 'Rena в інвентарі',
  'goldenArcher.registeredLabel': 'Зареєстровані Rena',
  'goldenArcher.register': 'Зареєструвати',
  'entryStatus.open': "Відкрито",
  'entryStatus.busy': "Усередині група",
  'entryStatus.running': "Триває",
  'entryStatus.opensIn': "Відкриється через {time}",
} satisfies Partial<Record<keyof typeof en, string>>;
