/** Bulgarian text of the `chat` HUD element. */

import type en from './en';

export default {
  'chat.channel': 'Канал',
  'chat.global': 'Глобален',
  'chat.optimized': 'Оптимизиран режим (скриване на съобщенията)',
  'chat.normal': 'Обикновен',
  'chat.gens': 'Gens',
  'chat.blockWhisper': 'Блокирай шепота',
  'chat.system': 'Системни съобщения',
  'chat.minimize': 'Свиване на чата',
  'chat.expand': 'Разгъване на чата',
  'chat.log': 'Дневник на чата',
  'chat.frame': 'Рамка',
  'chat.size': 'Размер',
  'chat.alpha': 'Прозрачност',
  'chat.whisperOff': 'Шепотът е изключен (F3)',
  'chat.emoji.button': 'Емоджи',
  'chat.emoji.recent': 'Последно използвани',
  'chat.latest': 'Към най-новите съобщения',
} satisfies Partial<Record<keyof typeof en, string>>;
