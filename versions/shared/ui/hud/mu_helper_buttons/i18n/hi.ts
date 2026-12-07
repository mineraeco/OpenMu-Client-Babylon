/** hi text of `versions/shared/ui/hud/mu_helper_buttons`. */

import type en from './en';

export default {
  'muHelperButtons.start': 'हेल्पर शुरू करें',
  'muHelperButtons.stop': 'हेल्पर रोकें',
  'muHelperButtons.settings': 'हेल्पर सेटिंग',
  'muHelperButtons.nextLevel': "Next level ~{time}",
  'muHelperButtons.nextLevelHelp': "{amount} experience to the next level, at the pace of the last minute",
  'muHelperButtons.uptime': "Time on",
  'muHelperButtons.uptimeHelp': "How long the helper has been running",
} satisfies Partial<Record<keyof typeof en, string>>;
