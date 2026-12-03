/** Chinese text of the `party` module. */

import type en from './en';

export default {
  'party.cannotReach': "无法到达{name}身边。请确认该成员在线，并且你可以移动到其所在地图。",
  'party.joined': '你加入了队伍。',
} satisfies Partial<Record<keyof typeof en, string>>;
