/** Korean text of the `mu_helper_buttons` HUD element. */

import type en from './en';

export default {
  'muHelperButtons.start': '헬퍼 시작',
  'muHelperButtons.stop': '헬퍼 중지',
  'muHelperButtons.settings': '헬퍼 설정',
  'muHelperButtons.nextLevel': "Next level ~{time}",
  'muHelperButtons.nextLevelHelp': "{amount} experience to the next level, at the pace of the last minute",
  'muHelperButtons.uptime': "Time on",
  'muHelperButtons.uptimeHelp': "How long the helper has been running",
} satisfies Partial<Record<keyof typeof en, string>>;
