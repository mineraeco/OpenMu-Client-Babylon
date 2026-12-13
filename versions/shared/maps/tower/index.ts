import { ENUM_WORLD } from '@/core/types';
import type { MapLayer } from '@/controllers/maps/layer';
import { stadiumLayer } from '../stadium';

/**
 * The infinite tower: one hall with an entrance, drawn with the Stadium's tiles, models and light.
 * Only the ground files are its own (`World83`). Every floor is this same hall.
 */
export const towerLayer: MapLayer = {
  ...stadiumLayer,
  name: 'tower',
  worlds: [ENUM_WORLD.WD_82TOWER],
  assetWorld: 7,
  terrainWorld: 83,
  minimapImage: { url: new URL('./minimap.webp', import.meta.url).href, width: 1024, height: 1024 },
  spawn: { x: 161, y: 126 },
  outdoor: false,
  create: world => import('./create').then(m => m.createTower(world)),
};
