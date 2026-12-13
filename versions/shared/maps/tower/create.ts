import type { World } from '@/ecs/world';
import { StadiumBrazierObject } from '../stadium/brazierObject';

/** The braziers along the walls; everything else in the hall is plain scenery. */
export async function createTower(world: World) {
  if (world.terrain) world.terrain.MapTileObjects[9] = StadiumBrazierObject;
}
