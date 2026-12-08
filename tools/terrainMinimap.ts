/**
 * Draws a top-down minimap for a world that ships no `mini_map.OZT`, the way
 * `versions/shared/maps/stadium/minimap.webp` was made: the terrain tiles as
 * the map file lays them, lit by the baked `TerrainLight`, with the ground you
 * cannot walk on darkened so the roads, walls and gates read at a glance.
 *
 * The picture follows the minimap sheet's axes: tile Y across, tile X down
 * (`left = y / 256, top = x / 256`, see `windows/gm_panel/mapView.tsx`).
 *
 * ## Running it
 *
 * ```
 * npx vite-node tools/terrainMinimap.ts -- 31 versions/shared/maps/valleyofloren/minimap.webp
 * ```
 *
 * The first argument is the `Data/World<N>` folder, the second the output.
 * The output is committed, so this is a tool you run when the map changes,
 * not part of the build.
 */

import { readFileSync } from 'fs';
import { resolve } from 'path';
import sharp from 'sharp';
import { parseTerrainMapping } from '../src/controllers/terrain/parseTerrainMapping';
import { decryptMapFile, convertBux } from '../src/controllers/terrain/mapFileEncryption';
import { TERRAIN_SIZE, TW_NOGROUND, TW_NOMOVE } from '../src/controllers/terrain/consts';
import { FULL_TILES } from '../versions/shared/maps/recipes';

/** Output pixels per terrain tile: 1024 px for the 256 tiles, as the stadium's picture. */
const SCALE = 4;
/** Texture pixels one terrain tile spans when sampling a tile texture. */
const TEXELS_PER_TILE = 16;
/** How much of its colour unwalkable ground keeps. */
const BLOCKED_SHADE = 0.3;
/** Overall brightness: the light bake alone leaves the picture too dark to read. */
const BRIGHTNESS = 1.35;

type Texture = { data: Buffer; width: number; height: number };

async function readJpeg(path: string): Promise<Texture | null> {
  try {
    const { data, info } = await sharp(path).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    return { data, width: info.width, height: info.height };
  } catch {
    return null;
  }
}

/** The walk attribute, one word per tile (`parseTerrainAttribute` without its per-world probe). */
function readAttributes(path: string): Uint16Array {
  const raw = new Uint8Array(readFileSync(path));
  const data = new Uint8Array(raw.length);
  decryptMapFile(data, raw, raw.length);
  convertBux(data, raw.length);
  const result = new Uint16Array(TERRAIN_SIZE * TERRAIN_SIZE);
  const wide = raw.length === TERRAIN_SIZE * TERRAIN_SIZE * 2 + 4;
  for (let i = 0; i < result.length; i++) {
    result[i] = wide ? data[4 + i * 2] | (data[5 + i * 2] << 8) : data[4 + i];
  }
  return result;
}

function sample(texture: Texture | null, u: number, v: number, out: number[]): void {
  if (!texture) {
    out[0] = out[1] = out[2] = 0;
    return;
  }
  const x = ((Math.floor(u) % texture.width) + texture.width) % texture.width;
  const y = ((Math.floor(v) % texture.height) + texture.height) % texture.height;
  const at = (y * texture.width + x) * 3;
  out[0] = texture.data[at];
  out[1] = texture.data[at + 1];
  out[2] = texture.data[at + 2];
}

async function main() {
  const [world, output] = process.argv.slice(2).filter(arg => arg !== '--');
  if (!world || !output) throw new Error('usage: terrainMinimap.ts <world folder number> <output.webp>');
  const folder = resolve('Data', `World${world}`);
  const mapping = await parseTerrainMapping(new Uint8Array(readFileSync(`${folder}/EncTerrain${world}.map`)));
  const attributes = readAttributes(`${folder}/EncTerrain${world}.att`);
  const tiles = await Promise.all(FULL_TILES.map(name => readJpeg(`${folder}/${name}.jpg`)));
  const light = await readJpeg(`${folder}/TerrainLight.jpg`);

  const size = TERRAIN_SIZE * SCALE;
  const pixels = Buffer.alloc(size * size * 3);
  const a = [0, 0, 0];
  const b = [0, 0, 0];
  const lit = [0, 0, 0];
  for (let row = 0; row < size; row++) {
    for (let col = 0; col < size; col++) {
      const x = Math.floor(row / SCALE);
      const y = Math.floor(col / SCALE);
      const index = y * TERRAIN_SIZE + x;
      const u = (y * SCALE + (col % SCALE)) * (TEXELS_PER_TILE / SCALE);
      const v = (x * SCALE + (row % SCALE)) * (TEXELS_PER_TILE / SCALE);
      sample(tiles[mapping.layer1[index]] ?? null, u, v, a);
      const alpha = mapping.layer2[index] === 255 ? 0 : mapping.alpha[index] / 255;
      if (alpha > 0) {
        sample(tiles[mapping.layer2[index]] ?? null, u, v, b);
        for (let c = 0; c < 3; c++) a[c] = a[c] * (1 - alpha) + b[c] * alpha;
      }
      if (light) {
        sample(light, x * (light.width / TERRAIN_SIZE), y * (light.height / TERRAIN_SIZE), lit);
      } else {
        lit[0] = lit[1] = lit[2] = 255;
      }
      const blocked = (attributes[index] & (TW_NOMOVE | TW_NOGROUND)) !== 0;
      const shade = BRIGHTNESS * (blocked ? BLOCKED_SHADE : 1);
      const at = (row * size + col) * 3;
      for (let c = 0; c < 3; c++) pixels[at + c] = Math.min(255, a[c] * (lit[c] / 255) * shade);
    }
  }

  await sharp(pixels, { raw: { width: size, height: size, channels: 3 } }).webp({ quality: 82 }).toFile(output);
  console.log(`wrote ${output} (${size}x${size})`);
}

void main();
