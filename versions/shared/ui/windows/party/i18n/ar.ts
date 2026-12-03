/** ar text of `versions/shared/ui/windows/party`. */

import type en from './en';

export default {
  'party.online': "متصل",
  'party.go': "اذهب",
  'party.goTo': "الذهاب إلى {name}",
  'party.recruit': "فتح AutoParty",
  'party.guildOnly': "أعضاء النقابة فقط",
  'party.openGroups': "المجموعات المفتوحة",
  'party.noOpenGroups': "لا توجد مجموعات مفتوحة في هذه القناة.",
  'party.transfer': "نقل القيادة إلى {name}؟",
  'party.unavailable': "تغيّرت المجموعة أو الإجراء غير متاح.",
  'party.title': 'الفريق',
  'party.leader': 'قائد الفريق',
  'party.leave': 'مغادرة الفريق',
  'party.kick': 'طرد اللاعب {name}',
  'party.nearby': 'لاعبون قريبون',
  'party.nearbyEmpty': 'قف بجانب لاعب لدعوته.',
  'party.tradeWith': 'التبادل مع {name}',
  'party.notInParty': 'لست في فريق.',
  'party.invite': 'دعوة',
  'party.shop': 'المتجر',
} satisfies Partial<Record<keyof typeof en, string>>;
