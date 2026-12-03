/** tr text of `src/modules/party`. */

import type en from './en';

export default {
  'party.cannotReach': "{name} adlı oyuncuya ulaşılamıyor. Oyuncunun çevrimiçi olduğunu ve haritasına geçebildiğini kontrol et.",
  'party.joined': 'Gruba katıldın.',
} satisfies Partial<Record<keyof typeof en, string>>;
