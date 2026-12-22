/** hi text of `versions/shared/ui/windows/vault`. */

import type en from './en';

export default {
  'vault.depositJewels': "रत्न स्थानांतरित करें",
  'vault.sort': "तिजोरी व्यवस्थित करें",
  'vault.depositJewelsHint': 'इन्वेंटरी के सारे रत्न तिजोरी में डालें',
  'vault.title': 'तिजोरी',
  'vault.unlocked': 'खुली',
  'vault.locked': 'बंद',
  'vault.fee': 'शुल्क',
  'vault.deposit': 'Zen जमा करें',
  'vault.withdraw': 'Zen निकालें',
  'vault.pin': 'तिजोरी PIN',
  'vault.tab': "तिजोरी {tab}",
  'vault.buyTab': "WCoin दुकान से तिजोरी का एक और टैब खरीदो",
} satisfies Partial<Record<keyof typeof en, string>>;
