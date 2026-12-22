/** bn text of `versions/shared/ui/windows/vault`. */

import type en from './en';

export default {
  'vault.depositJewels': "রত্ন সরান",
  'vault.sort': "সিন্দুক গোছান",
  'vault.depositJewelsHint': 'ইনভেন্টরির সব রত্ন ভান্ডারে সরান',
  'vault.title': 'ভান্ডার',
  'vault.unlocked': 'খোলা',
  'vault.locked': 'তালাবদ্ধ',
  'vault.fee': 'ফি',
  'vault.deposit': 'Zen জমা দিন',
  'vault.withdraw': 'Zen তুলুন',
  'vault.pin': 'ভান্ডারের PIN',
  'vault.tab': "সিন্দুক {tab}",
  'vault.buyTab': "WCoin দোকান থেকে সিন্দুকের আরও একটি ট্যাব কেনো",
} satisfies Partial<Record<keyof typeof en, string>>;
