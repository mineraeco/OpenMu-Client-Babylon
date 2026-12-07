/** bn text of `versions/shared/ui/hud/mu_helper_buttons`. */

import type en from './en';

export default {
  'muHelperButtons.start': 'হেল্পার চালু',
  'muHelperButtons.stop': 'হেল্পার বন্ধ',
  'muHelperButtons.settings': 'হেল্পার সেটিংস',
  'muHelperButtons.nextLevel': "Next level ~{time}",
  'muHelperButtons.nextLevelHelp': "{amount} experience to the next level, at the pace of the last minute",
  'muHelperButtons.uptime': "Time on",
  'muHelperButtons.uptimeHelp': "How long the helper has been running",
} satisfies Partial<Record<keyof typeof en, string>>;
