/** German text of the `chat` HUD element. */

import type en from './en';

export default {
  'chat.channel': 'Kanal',
  'chat.global': 'Global',
  'chat.optimized': 'Optimierter Modus (Nachrichten ausblenden)',
  'chat.normal': 'Normal',
  'chat.gens': 'Gens',
  'chat.blockWhisper': 'Flüstern blockieren',
  'chat.system': 'Systemnachrichten',
  'chat.minimize': 'Chat einklappen',
  'chat.expand': 'Chat ausklappen',
  'chat.log': 'Chatprotokoll',
  'chat.frame': 'Rahmen',
  'chat.size': 'Größe',
  'chat.alpha': 'Transparenz',
  'chat.whisperOff': 'Flüstern ist aus (F3)',
  'chat.emoji.button': 'Emojis',
  'chat.emoji.recent': 'Zuletzt verwendet',
  'chat.latest': 'Zurück zu den neuesten Nachrichten',
} satisfies Partial<Record<keyof typeof en, string>>;
