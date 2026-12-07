/** hu text of `versions/shared/ui/hud/mu_helper_buttons`. */

import type en from './en';

export default {
  'muHelperButtons.start': 'Helper indítása',
  'muHelperButtons.stop': 'Helper leállítása',
  'muHelperButtons.settings': 'Helper beállításai',
  'muHelperButtons.nextLevel': "Next level ~{time}",
  'muHelperButtons.nextLevelHelp': "{amount} experience to the next level, at the pace of the last minute",
  'muHelperButtons.uptime': "Time on",
  'muHelperButtons.uptimeHelp': "How long the helper has been running",
} satisfies Partial<Record<keyof typeof en, string>>;
