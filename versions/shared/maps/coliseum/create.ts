import type { World } from '@/ecs/world';
import { StadiumBrazierObject } from '../stadium/brazierObject';

/** The braziers on the ring; everything else is plain scenery. */
export async function createColiseum(world: World) {
  if (world.terrain) world.terrain.MapTileObjects[9] = StadiumBrazierObject;
}
