/** uk text of `versions/shared/ui/windows/party`. */

import type en from './en';

export default {
  'party.online': "У мережі",
  'party.go': "Іти",
  'party.goTo': "Іти до гравця {name}",
  'party.recruit': "Відкрити AutoParty",
  'party.guildOnly': "Лише члени гільдії",
  'party.openGroups': "Відкриті групи",
  'party.noOpenGroups': "На цьому каналі немає відкритих груп.",
  'party.transfer': "Передати лідерство гравцю {name}?",
  'party.unavailable': "Група змінилася або дія недоступна.",
  'party.title': 'Група',
  'party.leader': 'Лідер групи',
  'party.leave': 'Покинути групу',
  'party.kick': 'Виключити: {name}',
  'party.nearby': 'Гравці поруч',
  'party.nearbyEmpty': 'Станьте поруч із гравцем, щоб надіслати запрошення.',
  'party.tradeWith': 'Обмін із гравцем {name}',
  'party.notInParty': 'Ви не в групі.',
  'party.invite': 'Запросити',
  'party.shop': 'Крамниця',
} satisfies Partial<Record<keyof typeof en, string>>;
