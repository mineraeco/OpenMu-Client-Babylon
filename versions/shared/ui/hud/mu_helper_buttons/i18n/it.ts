/** Italian text of the `mu_helper_buttons` HUD element. */

import type en from './en';

export default {
  'muHelperButtons.start': 'Avvia assistente',
  'muHelperButtons.stop': 'Ferma assistente',
  'muHelperButtons.settings': 'Impostazioni assistente',
  'muHelperButtons.nextLevel': "Prossimo livello ~{time}",
  'muHelperButtons.nextLevelHelp': "{amount} experience to the next level, at the pace of the last minute",
  'muHelperButtons.uptime': "Attivo da",
  'muHelperButtons.uptimeHelp': "Da quanto tempo l'aiutante è attivo",
} satisfies Partial<Record<keyof typeof en, string>>;
