/** Japanese text of the `events` window. */

import type en from './en';

export default {
  'goldenArcher.title': 'ゴールデンアーチャー',
  'goldenArcher.intro1': 'レナを持ってきてください',
  'goldenArcher.intro2': '登録して差し上げます。',
  'goldenArcher.intro3': '励む者には報いがあります。',
  'goldenArcher.renaLabel': '所持しているレナ',
  'goldenArcher.registeredLabel': '登録済みのレナ',
  'goldenArcher.register': '登録',
  'entryStatus.open': "開放中",
  'entryStatus.busy': "パーティーが中にいます",
  'entryStatus.running': "進行中",
  'entryStatus.opensIn': "あと {time} で開放",
} satisfies Partial<Record<keyof typeof en, string>>;
