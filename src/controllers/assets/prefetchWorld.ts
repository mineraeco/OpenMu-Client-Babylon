import { ENUM_WORLD } from '@/core/types';
import { resolveUrlToDataFolder } from './resolveUrlToDataFolder';
import { plainBytes } from './compressedAssets';
import { downloadDataBytesBuffer } from './download';
import { getTilesList } from '../terrain/getTilesList';
import { assetWorldNum } from './worldAssets';
import { maps } from '../maps';

/**
 * One in-memory promise per terrain file URL, shared by `prefetchWorldTerrain`
 * and `getTerrainData`: a prefetch started on the gate trigger / warp request
 * is the very same promise the loader later awaits, so the download is never
 * paid twice. Entries are consumed (deleted) by the loader, which keeps the
 * map bounded to whatever was prefetched but never loaded.
 */
const pending = new Map<string, Promise<Uint8Array>>();

/** Fetch a `Data/` file through the shared cache (`World4/EncTerrain4.att`). */
export function fetchTerrainFile(url: string): Promise<Uint8Array> {
  let p = pending.get(url);
  if (!p) {
    p = downloadDataBytesBuffer(url);
    p.catch(() => { if (pending.get(url) === p) pending.delete(url); });
    pending.set(url, p);
  }
  return p;
}

/** Same as `fetchTerrainFile`, but the entry leaves the cache with the caller. */
export function consumeTerrainFile(url: string): Promise<Uint8Array> {
  const p = fetchTerrainFile(url);
  pending.delete(url);
  return p;
}

/** Re-read the original asset when a prefetched or compressed copy could not build a map. */
export function reloadTerrainFile(url: string): Promise<Uint8Array> {
  pending.delete(url);
  return plainBytes(resolveUrlToDataFolder(url), { cache: 'reload', signal: AbortSignal.timeout(45_000) });
}

/** The five terrain files and the tile textures of one world, in load order. A map with its own ground (`terrainWorld`) has its own light too. */
export function terrainFilesFor(map: ENUM_WORLD): string[] {
  const folder = `World${assetWorldNum(map)}/`;
  const groundNum = maps.terrainWorldNum(map);
  const ground = `World${groundNum}/`;

  return [
    `${ground}EncTerrain${groundNum}.att`,
    `${ground}TerrainHeight.OZB`,
    `${ground}EncTerrain${groundNum}.map`,
    `${ground}TerrainLight.OZJ`,
    `${ground}EncTerrain${groundNum}.obj`,
    ...getTilesList(map).map(tile => `${folder}${tile}.OZJ`),
  ];
}

export function prefetchWorldTerrain(map: ENUM_WORLD): void {
  for (const file of terrainFilesFor(map)) {
    fetchTerrainFile(file).catch(() => {});
  }
}
