import { ENUM_WORLD } from '@/core/types';
import type { MapLayer } from '@/controllers/maps/layer';
import type { MinimapMarker, MinimapMarkerKind } from '@/controllers/terrain/minimapData';
import { dungeonLayer } from '../dungeon';

// The gate to the next floor, in the north wall of the hall. A type-only import keeps
// the terrain code out of the map table.
const PORTAL: typeof MinimapMarkerKind.Portal = 2;
const MINIMAP_MARKERS: readonly MinimapMarker[] = [
  { kind: PORTAL, x: 161, y: 181, rotation: 180, name: '' },
];

/**
 * The infinite tower: one hall with an entrance, built from the Dungeon's floor and walls.
 * The ground and its light are its own (`World83`); tiles, models and lighting are the Dungeon's.
 * Every floor is this same hall.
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
