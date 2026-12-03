/** bn text of `versions/shared/ui/windows/party`. */

import type en from './en';

export default {
  'party.online': "অনলাইন",
  'party.go': "যাও",
  'party.goTo': "{name}-এর কাছে যাও",
  'party.recruit': "AutoParty খুলুন",
  'party.guildOnly': "শুধু গিল্ড সদস্য",
  'party.openGroups': "খোলা দল",
  'party.noOpenGroups': "এই চ্যানেলে কোনো খোলা দল নেই।",
  'party.transfer': "{name}-কে নেতৃত্ব দেবেন?",
  'party.unavailable': "দল বদলে গেছে অথবা এই কাজটি করা যাচ্ছে না।",
  'party.title': 'পার্টি',
  'party.leader': 'পার্টি প্রধান',
  'party.leave': 'পার্টি ছেড়ে দিন',
  'party.kick': 'বের করুন: {name}',
  'party.nearby': 'কাছের খেলোয়াড়',
  'party.nearbyEmpty': 'আমন্ত্রণ জানাতে কোনো খেলোয়াড়ের পাশে দাঁড়ান।',
  'party.tradeWith': 'লেনদেন: {name}',
  'party.notInParty': 'কোনো পার্টিতে নেই।',
  'party.invite': 'আমন্ত্রণ',
  'party.shop': 'দোকান',
} satisfies Partial<Record<keyof typeof en, string>>;
