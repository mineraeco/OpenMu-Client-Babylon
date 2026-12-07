/** Vietnamese text of the `mu_helper_buttons` HUD element. */

import type en from './en';

export default {
  'muHelperButtons.start': 'Bật trợ thủ',
  'muHelperButtons.stop': 'Tắt trợ thủ',
  'muHelperButtons.settings': 'Cài đặt trợ thủ',
  'muHelperButtons.nextLevel': "Next level ~{time}",
  'muHelperButtons.nextLevelHelp': "{amount} experience to the next level, at the pace of the last minute",
  'muHelperButtons.uptime': "Time on",
  'muHelperButtons.uptimeHelp': "How long the helper has been running",
} satisfies Partial<Record<keyof typeof en, string>>;
