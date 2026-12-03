import { defineAnimation } from '@/controllers/anim';

import { ServerPlayerActionType } from '@versions/shared/objects/enum';

export default defineAnimation({
  action: 227,
  name: 'PLAYER_POINT_DANCE',
  // Reactions and social clips. The base table (ZzzOpenData.cpp:314-372).
  speed: 0.32,
  emote: true,
  serverActions: [ServerPlayerActionType.PointDance],
});
