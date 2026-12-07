/** French text of the `mu_helper_buttons` HUD element. */

import type en from './en';

export default {
  'muHelperButtons.start': "Lancer l'assistant",
  'muHelperButtons.stop': "Arrêter l'assistant",
  'muHelperButtons.settings': "Réglages de l'assistant",
  'muHelperButtons.nextLevel': "Niveau suivant ~{time}",
  'muHelperButtons.nextLevelHelp': "{amount} experience to the next level, at the pace of the last minute",
  'muHelperButtons.uptime': "Actif depuis",
  'muHelperButtons.uptimeHelp': "Depuis combien de temps l'assistant tourne",
} satisfies Partial<Record<keyof typeof en, string>>;
