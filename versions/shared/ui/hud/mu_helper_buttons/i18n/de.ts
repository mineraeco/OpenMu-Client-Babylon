/** German text of the `mu_helper_buttons` HUD element. */

import type en from './en';

export default {
  'muHelperButtons.start': 'Helfer starten',
  'muHelperButtons.stop': 'Helfer stoppen',
  'muHelperButtons.settings': 'Helfer-Einstellungen',
  'muHelperButtons.nextLevel': "Nächstes Level ~{time}",
  'muHelperButtons.nextLevelHelp': "{amount} experience to the next level, at the pace of the last minute",
  'muHelperButtons.uptime': "Aktiv seit",
  'muHelperButtons.uptimeHelp': "Wie lange der Helfer schon läuft",
} satisfies Partial<Record<keyof typeof en, string>>;
