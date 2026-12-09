/** zh-Hant text of `versions/shared/ui/windows/events`. */

import type en from './en';

export default {
  'goldenArcher.title': '黃金弓箭手',
  'goldenArcher.intro1': '把你的蕾娜交給我',
  'goldenArcher.intro2': '我會替你登記。',
  'goldenArcher.intro3': '勤勉之人必有回報。',
  'goldenArcher.renaLabel': '背包中的蕾娜',
  'goldenArcher.registeredLabel': '已登記的蕾娜',
  'goldenArcher.register': '登記',
  'entryStatus.open': "現在開放",
  'entryStatus.busy': "有隊伍在裡面",
  'entryStatus.running': "進行中",
  'entryStatus.opensIn': "{time} 後開放",
} satisfies Partial<Record<keyof typeof en, string>>;
