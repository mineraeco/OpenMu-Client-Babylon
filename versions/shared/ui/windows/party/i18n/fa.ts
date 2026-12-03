/** fa text of `versions/shared/ui/windows/party`. */

import type en from './en';

export default {
  'party.online': "آنلاین",
  'party.go': "برو",
  'party.goTo': "رفتن نزد {name}",
  'party.recruit': "باز کردن AutoParty",
  'party.guildOnly': "فقط اعضای گیلد",
  'party.openGroups': "گروه‌های باز",
  'party.noOpenGroups': "در این کانال گروه بازی نیست.",
  'party.transfer': "رهبری به {name} منتقل شود؟",
  'party.unavailable': "گروه تغییر کرده یا این کار در دسترس نیست.",
  'party.title': 'گروه',
  'party.leader': 'رهبر گروه',
  'party.leave': 'ترک گروه',
  'party.kick': 'بیرون کردن بازیکن {name}',
  'party.nearby': 'بازیکنان نزدیک',
  'party.nearbyEmpty': 'برای دعوت، کنار یک بازیکن بایستید.',
  'party.tradeWith': 'معامله با بازیکن {name}',
  'party.notInParty': 'در گروهی نیستید.',
  'party.invite': 'دعوت',
  'party.shop': 'فروشگاه',
} satisfies Partial<Record<keyof typeof en, string>>;
