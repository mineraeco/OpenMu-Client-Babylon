/** id text of `versions/shared/ui/windows/events`. */

import type en from './en';

export default {
  'goldenArcher.title': 'Pemanah Emas',
  'goldenArcher.intro1': 'Bawakan Rena milikmu',
  'goldenArcher.intro2': 'dan aku akan mendaftarkannya.',
  'goldenArcher.intro3': 'Hadiah menanti mereka yang tekun.',
  'goldenArcher.renaLabel': 'Rena di inventaris',
  'goldenArcher.registeredLabel': 'Rena terdaftar',
  'goldenArcher.register': 'Daftarkan',
  'entryStatus.open': "Buka sekarang",
  'entryStatus.busy': "Ada party di dalam",
  'entryStatus.running': "Berlangsung",
  'entryStatus.opensIn': "Buka dalam {time}",
} satisfies Partial<Record<keyof typeof en, string>>;
