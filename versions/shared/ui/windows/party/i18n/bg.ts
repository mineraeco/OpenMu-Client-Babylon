/** Bulgarian text of the `party` window. */

import type en from './en';

export default {
  'party.online': "Онлайн",
  'party.go': "Отиди",
  'party.goTo': "Отиди при {name}",
  'party.recruit': "Отвори AutoParty",
  'party.guildOnly': "Само членове на гилдията",
  'party.openGroups': "Отворени групи",
  'party.noOpenGroups': "Няма отворени групи в този канал.",
  'party.transfer': "Прехвърляне на водачеството на {name}?",
  'party.unavailable': "Групата е променена или действието е недостъпно.",
  'party.title': 'Група',
  'party.leader': 'Водач на групата',
  'party.leave': 'Напусни групата',
  'party.kick': 'Изгони {name}',
  'party.nearby': 'Играчи наблизо',
  'party.nearbyEmpty': 'Застани до играч, за да го поканиш.',
  'party.tradeWith': 'Размяна с {name}',
  'party.notInParty': 'Не си в група.',
  'party.invite': 'Покани',
  'party.shop': 'Магазин',
} satisfies Partial<Record<keyof typeof en, string>>;
