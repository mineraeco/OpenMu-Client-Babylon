import { ENUM_WORLD } from '@/core/types';
import type { MapLayer } from '@/controllers/maps/layer';
import type { MinimapMarker, MinimapMarkerKind } from '@/controllers/terrain/minimapData';
import { dungeonLayer } from '../dungeon';

// The gates to the next floor, in the north wall of each room (TowerRooms.cs). A type-only import keeps
// the terrain code out of the map table.
const PORTAL: typeof MinimapMarkerKind.Portal = 2;
const GATES: readonly (readonly [number, number])[] = [[161, 181], [113, 181], [209, 181], [113, 113], [161, 113], [209, 113]];
const MINIMAP_MARKERS: readonly MinimapMarker[] = GATES.map(([x, y]) => ({ kind: PORTAL, x, y, rotation: 180, name: '' }));

/**
 * The infinite tower: an entrance and six rooms, built from the Dungeon's floor, caves and walls
 * (mekkamu-memo, torre-infinita/planta-torre.py). The ground and its light are its own (`World83`);
 * tiles, models and lighting are the Dungeon's. A visit starts in the hall; the server picks the room of each later floor.
 */
export const towerLayer: MapLayer = {
  ...dungeonLayer,
  name: 'tower',
  worlds: [ENUM_WORLD.WD_82TOWER],
  assetWorld: 2,
  terrainWorld: 83,
  minimapImage: { url: new URL('./minimap.webp', import.meta.url).href, width: 1024, height: 1024 },
  minimapMarkers: MINIMAP_MARKERS,
  spawn: { x: 161, y: 126 },
};
