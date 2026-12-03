/** Italian text of the `chat` HUD element. */

import type en from './en';

export default {
  'chat.channel': 'Canale',
  'chat.global': 'Globale',
  'chat.optimized': 'Modalità ottimizzata (nascondi messaggi)',
  'chat.normal': 'Normale',
  'chat.gens': 'Gens',
  'chat.blockWhisper': 'Blocca i sussurri',
  'chat.system': 'Messaggi di sistema',
  'chat.minimize': 'Riduci la chat',
  'chat.expand': 'Espandi la chat',
  'chat.log': 'Registro della chat',
  'chat.frame': 'Cornice',
  'chat.size': 'Dimensione',
  'chat.alpha': 'Trasparenza',
  'chat.whisperOff': 'I sussurri sono disattivati (F3)',
  'chat.emoji.button': 'Emoji',
  'chat.emoji.recent': 'Usate di recente',
  'chat.latest': 'Torna ai messaggi più recenti',
} satisfies Partial<Record<keyof typeof en, string>>;
