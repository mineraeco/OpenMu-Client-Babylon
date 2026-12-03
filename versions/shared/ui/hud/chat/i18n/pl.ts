/** Polish text of the `chat` HUD element. */

import type en from './en';

export default {
  'chat.channel': 'Kanał',
  'chat.global': 'Globalny',
  'chat.optimized': 'Tryb zoptymalizowany (ukryj wiadomości)',
  'chat.normal': 'Zwykły',
  'chat.gens': 'Gens',
  'chat.blockWhisper': 'Blokuj szepty',
  'chat.system': 'Komunikaty systemowe',
  'chat.minimize': 'Zwiń czat',
  'chat.expand': 'Rozwiń czat',
  'chat.log': 'Dziennik czatu',
  'chat.frame': 'Ramka',
  'chat.size': 'Rozmiar',
  'chat.alpha': 'Przezroczystość',
  'chat.whisperOff': 'Szepty są wyłączone (F3)',
  'chat.emoji.button': 'Emoji',
  'chat.emoji.recent': 'Ostatnio używane',
  'chat.latest': 'Wróć do najnowszych wiadomości',
} satisfies Partial<Record<keyof typeof en, string>>;
