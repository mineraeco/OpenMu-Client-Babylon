import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { World } from '@/ecs/world';
import { ENUM_WORLD } from '@/core/types';
import { EventBus } from '@/core/eventBus';
import { maps } from '../maps';
import { getTerrainData, prepareTerrain } from './getTerrainData';
import { loadMapIntoScene } from './loadMapIntoScene';

vi.mock('./getTerrainData', () => ({
  prepareTerrain: vi.fn(), getTerrainData: vi.fn(), disposePreparedTerrain: vi.fn(),
}));
vi.mock('./minimap', () => ({ evictWorldMinimaps: vi.fn(), prefetchWorldMinimap: vi.fn() }));
vi.mock('./terrainGrass', () => ({ disposeGrassField: vi.fn() }));
vi.mock('../assets/modelLoader', () => ({ evictContainers: vi.fn() }));
vi.mock('../render/objectShadow', () => ({ setShadowWorld: vi.fn() }));
vi.mock('../lighting/director', () => ({ lookDirector: () => null }));
vi.mock('../render/propBatches', () => ({ disposePropBatches: vi.fn(), propBatchingActive: () => false }));

function sceneFixture() {
  const meshes: unknown[] = [];
  const scene = { meshes };
  const actor = { worldIndex: ENUM_WORLD.WD_0LORENCIA, netId: 15 };
  const world = { scene, terrain: null, with: () => [actor], remove: vi.fn() };
  const mesh = (worldIndex: ENUM_WORLD) => {
    let disposed = false;
    const ground = {
      metadata: { worldIndex },
      isDisposed: () => disposed, getScene: () => scene, getTotalVertices: () => 4, getTotalIndices: () => 6,
      material: { dispose: vi.fn() }, isEnabled: () => true, isVisible: true, isReady: () => true,
      dispose: () => { disposed = true; },
    };
    meshes.push(ground);
    return ground;
  };
  vi.mocked(prepareTerrain).mockImplementation(async () => ({} as Awaited<ReturnType<typeof prepareTerrain>>));
  vi.mocked(getTerrainData).mockImplementation(async (_world, map) => ({
    terrain: mesh(map), objects: [],
  }) as unknown as Awaited<ReturnType<typeof getTerrainData>>);
  return { world: world as unknown as World, actor, remove: world.remove };
}

describe('character terrain recovery', () => {
  const map = ENUM_WORLD.WD_0LORENCIA;
  beforeEach(() => { vi.useFakeTimers(); vi.clearAllMocks(); vi.spyOn(maps, 'create').mockResolvedValue(undefined); });
  afterEach(() => { vi.restoreAllMocks(); vi.useRealTimers(); });

  it('refetches a missing same-map ground and preserves nearby players while restoring it', async () => {
    const { world, actor, remove } = sceneFixture();
    await loadMapIntoScene(world, map);
    await loadMapIntoScene(world, map);
    expect(prepareTerrain).toHaveBeenCalledTimes(1);
    world.terrain?.mesh.dispose();
    const events: number[] = [];
    const onComplete = (e: { map: ENUM_WORLD }) => { events.push(e.map); };
    EventBus.on('warpCompleted', onComplete);
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      vi.mocked(prepareTerrain).mockRejectedValueOnce(new Error('transient failure'));
      await loadMapIntoScene(world, map);
      expect(events).toEqual([]);
      await vi.advanceTimersByTimeAsync(400);
      expect(prepareTerrain).toHaveBeenLastCalledWith(world.scene, map, true);
      expect(world.terrain?.mesh.isDisposed()).toBe(false);
      expect(remove).not.toHaveBeenCalledWith(actor);
      expect(events).toEqual([map]);
    } finally { EventBus.off('warpCompleted', onComplete); log.mockRestore(); }
  });

  it('replaces a live mesh belonging to the previous character’s map', async () => {
    const { world } = sceneFixture();
    await loadMapIntoScene(world, map);
    const ground = world.terrain?.mesh;
    if (!ground) throw new Error('Expected a loaded map');
    ground.metadata.worldIndex = ENUM_WORLD.WD_3NORIA;
    await loadMapIntoScene(world, map);
    expect(ground.isDisposed()).toBe(true);
    expect(world.terrain?.mesh.metadata.worldIndex).toBe(map);
    expect(prepareTerrain).toHaveBeenCalledTimes(2);
  });

  it('discards a pending retry when a new character requests another destination', async () => {
    const { world } = sceneFixture();
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      vi.mocked(prepareTerrain).mockRejectedValueOnce(new Error('transient failure'));
      await loadMapIntoScene(world, map);
      await loadMapIntoScene(world, ENUM_WORLD.WD_3NORIA);
      await vi.advanceTimersByTimeAsync(5000);
      expect(world.mapIndex).toBe(ENUM_WORLD.WD_3NORIA);
      expect(prepareTerrain).toHaveBeenCalledTimes(2);
    } finally { log.mockRestore(); }
  });
});
