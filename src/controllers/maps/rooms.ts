import type { ENUM_WORLD } from '../../core/types';
import { parseTerrainObjects } from '../terrain/parseTerrainObjects';
import { downloadDataBytesBuffer } from '../assets/download';
import { assetWorldNum } from '../assets/worldAssets';
import { setAreaMood } from '../render/sceneLook';
import { roomVolumeOf, type AreaLookName } from '../lighting/profiles';
import type { World } from '../../ecs/world';
import type { RoomFrame, RoomRecord, RoomSpec } from './roomEnumeration';

export { enumerateRooms, sameRoom } from './roomEnumeration';
export type { RoomFrame, RoomRecord, RoomSpec } from './roomEnumeration';

/**
 * The map's object records in tiles, from the same file the terrain loader
 * reads (a cache hit by the time a map's `create` runs).
 */
export async function loadRoomRecords(map: ENUM_WORLD): Promise<RoomRecord[]> {
  const worldNum = assetWorldNum(map);
  const bytes = await downloadDataBytesBuffer(
    `World${worldNum}/EncTerrain${worldNum}.obj`
  );

  return parseTerrainObjects(bytes).map(o => ({
    id: o.id,
    x: o.pos.x / 100,
    y: o.pos.y / 100,
    z: o.pos.z / 100,
  }));
}

export type RoomHooks = {
  readonly look: AreaLookName;
  readonly onEnter?: () => void;
  readonly onLeave?: () => void;
};

/** Roof and wall types of every room registered on a map. */
const structureTypes = new Map<ENUM_WORLD, Set<number>>();

const NO_TYPES: ReadonlySet<number> = new Set();

/** Structural models retain individual visibility when the surrounding scenery is batched. */
export function roomStructureTypes(map: ENUM_WORLD): ReadonlySet<number> {
  return structureTypes.get(map) ?? NO_TYPES;
}

export function registerRooms(
  world: World,
  rooms: readonly RoomFrame[],
  spec: RoomSpec,
  hooksFor: (room: RoomFrame) => RoomHooks
): void {
  const map = world.mapIndex;
  if (!world.terrain) return;
  const roofAreas = world.terrain.roofAreas ??= new Map();

  const structure = structureTypes.get(map) ?? new Set<number>();
  for (const type of spec.roofTypes) structure.add(type);
  for (const type of spec.wallTypes) structure.add(type);
  structureTypes.set(map, structure);

  for (const room of rooms) {
    const hooks = hooksFor(room);
    const volume = roomVolumeOf(room.min, room.max, {
      floorY: room.base,
      wallHeight: spec.wallHeight,
      roofHeight: spec.roofHeight,
    });

    const interactiveArea = {
      min: { x: volume.minX, y: volume.minY },
      max: { x: volume.maxX, y: volume.maxY },
      onEnter: () => {
        hooks.onEnter?.();
        setAreaMood(hooks.look, volume);
      },
      onLeave: () => {
        hooks.onLeave?.();
        setAreaMood(null);
      },
    };
    world.add({ worldIndex: map, interactiveArea });
    for (const index of room.roofIndices) roofAreas.set(index, interactiveArea);
  }
}
