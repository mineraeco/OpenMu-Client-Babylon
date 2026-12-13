import { ENUM_WORLD } from '@/core/types';
import type { MapLayer } from '@/controllers/maps/layer';
import { stadiumLayer } from '../stadium';

/**
 * The Coliseum: a round PvP arena drawn with the Arena's tiles, models and braziers.
 * Only the ground files are its own (`World84`, made by the vault's `coliseu/planta-coliseu.py`).
 */
export const coliseumLayer: MapLayer = {
  ...stadiumLayer,
  name: 'coliseum',
  worlds: [ENUM_WORLD.WD_83COLISEUM],
  assetWorld: 7,
  terrainWorld: 84,
  minimapImage: { url: new URL('./minimap.webp', import.meta.url).href, width: 1024, height: 1024 },
  spawn: { x: 121, y: 128 },
  outdoor: false,
  create: world => import('./create').then(m => m.createColiseum(world)),
};
