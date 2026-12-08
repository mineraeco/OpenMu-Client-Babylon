import { ENUM_WORLD } from '@/core/types';
import type { MapLayer } from '@/controllers/maps/layer';
import { FULL_TILES } from '../recipes';
import {
  VALLEY_OF_LOREN_BLEND_MESHES,
  VALLEY_OF_LOREN_EFFECT_ONLY_TYPES,
  VALLEY_OF_LOREN_EMISSIONS,
  VALLEYOFLOREN_MESH_ANIMATIONS,
} from './spec';
import { VALLEY_OF_LOREN_SOUND } from './sound';
import { VALLEY_OF_LOREN_LIGHTING } from './lighting';
import { sit } from '../shared/terrain';
import type { MinimapMarker, MinimapMarkerKind } from '@/controllers/terrain/minimapData';

/**
 * Valley of Loren (World31 / Object31) - the map entry: identity and the per-world data the
 * renderer, the terrain loader, the weather and the sound tables read.
 * The object classes and the setup function are in `create.ts`, loaded on demand.
 */

// ---- 1. data ---------------------------------------------------------------

const WORLDS: readonly ENUM_WORLD[] = [
  ENUM_WORLD.WD_30BATTLECASTLE,
];

// OpenMU's spawn gate (VersionSeasonSix/Gates.cs, the `isSpawnGate: true` row), centred.
const SPAWN = { x: 95, y: 38 } as const;

// Open sky ("Later worlds"). The original only rains on a few of the
// Season 2-6 fields (`CreateRain` on the Fortress days 1-3 and Loren Market,
// weather-gated leaves on Crywolf and the Valley); the rest are outdoors in
// the same sense Noria and Tarkan are.
const OUTDOOR = true;

// The world ships no mini_map.OZT nor marker table: the picture is drawn by `tools/terrainMinimap.ts`
// and the markers are the server's NPCs (VersionSeasonSix/Maps/ValleyOfLoren.cs) and gates.
// Type-only import: the map entry must not load `minimapData` (and `assets/mu`) at startup.
const NPC: typeof MinimapMarkerKind.Npc = 1;
const PORTAL: typeof MinimapMarkerKind.Portal = 2;
const MINIMAP_MARKERS: readonly MinimapMarker[] = [
  { kind: PORTAL, x: 28, y: 40, rotation: 0, name: 'Lorencia' },
  { kind: PORTAL, x: 163, y: 41, rotation: 0, name: 'Crywolf' },
  { kind: PORTAL, x: 160, y: 204, rotation: 0, name: 'Castle exit' },
  { kind: PORTAL, x: 94, y: 242, rotation: 0, name: 'Senior hall' },
  { kind: NPC, x: 139, y: 101, rotation: 0, name: 'Guard (Land of Trials)' },
  { kind: NPC, x: 179, y: 214, rotation: 0, name: 'Senior' },
  { kind: NPC, x: 86, y: 61, rotation: 0, name: 'Guardsman (Castle Siege)' },
  { kind: NPC, x: 90, y: 44, rotation: 0, name: 'Pamela the Supplier' },
  { kind: NPC, x: 89, y: 218, rotation: 0, name: 'Angela the Supplier' },
];

// ---- 2. state + readers ----------------------------------------------------
// None: the map's runtime state lives in the objects `create` binds.

// ---- 3. the layer ----------------------------------------------------------

export const valleyoflorenLayer: MapLayer = {
  name: 'valleyofloren',
  worlds: WORLDS,
  tiles: FULL_TILES,
  // Top-down World31 terrain and walkable boundaries, with tile Y across the image.
  minimapImage: { url: new URL('./minimap.webp', import.meta.url).href, width: 1024, height: 1024 },
  minimapMarkers: MINIMAP_MARKERS,
  spawn: SPAWN,
  outdoor: OUTDOOR,
  blendMeshes: VALLEY_OF_LOREN_BLEND_MESHES,
  effectOnly: VALLEY_OF_LOREN_EFFECT_ONLY_TYPES,
  emissions: VALLEY_OF_LOREN_EMISSIONS,
  render: { meshAnimations: VALLEYOFLOREN_MESH_ANIMATIONS },
  sound: VALLEY_OF_LOREN_SOUND,
  lighting: VALLEY_OF_LOREN_LIGHTING,
  terrain: { rest: { 84: sit(true) } },
  create: world => import('./create').then(m => m.createValleyOfLoren(world)),
};
