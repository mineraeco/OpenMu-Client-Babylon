import { describe, expect, it, vi } from 'vitest';
import { ENUM_WORLD } from '@/core/types';

const asked: string[] = [];
vi.mock('@/controllers/assets/mu', () => ({
  // An unindexed tree reports the missing Arena picture as available.
  hasDataFile: (path: string) => path === 'World1/mini_map.OZT' || path === 'World7/mini_map.OZT',
  resolveDataUrl: (path: string) => `./Data/${path}`,
  clearSpriteCache: () => {},
  loadMuSprite: (path: string) => {
    asked.push(path);
    return Promise.resolve({ url: 'blob:x', width: 1, height: 1 });
  },
}));
vi.mock('../assets/compressedAssets', () => ({
  fetchAssetBytes: (url: string) => {
    asked.push(url);
    return Promise.reject(new Error('not in this test'));
  },
  prefetchAsset: (url: string) => {
    asked.push(url);
    return Promise.resolve();
  },
}));

// The setup file's maps already loaded the minimap against the real loaders.
vi.resetModules();
const { loadWorldMinimap, prefetchWorldMinimap } = await import('./minimap');

describe('the minimap of a world', () => {
  it('is none, without a request, when the version has no picture for it', async () => {
    asked.length = 0;
    prefetchWorldMinimap(ENUM_WORLD.WD_2DEVIAS);

    expect(await loadWorldMinimap(ENUM_WORLD.WD_2DEVIAS)).toBeNull();
    expect(asked).toEqual([]);
  });

  it('uses the Arena terrain picture when the data pack omits its minimap', async () => {
    const { maps } = await import('../maps');
    const { stadiumLayer } = await import('../../../versions/shared/maps/stadium');
    const unregister = maps.register(stadiumLayer);
    try {
      asked.length = 0;
      prefetchWorldMinimap(ENUM_WORLD.WD_6STADIUM);
      const minimap = await loadWorldMinimap(ENUM_WORLD.WD_6STADIUM);
      expect(minimap?.image.url).toContain('minimap.webp');
      expect(minimap?.image.width).toBe(1024);
      expect(minimap?.markers).toEqual([]);
      expect(asked).toEqual([]);
    } finally {
      unregister();
    }
  });

  it("draws the Valley of Loren from its terrain picture, with the guard and the gates marked", async () => {
    const { maps } = await import('../maps');
    const { valleyoflorenLayer } = await import('../../../versions/shared/maps/valleyofloren');
    const unregister = maps.register(valleyoflorenLayer);
    try {
      const minimap = await loadWorldMinimap(ENUM_WORLD.WD_30BATTLECASTLE);
      expect(minimap?.image.url).toContain('minimap.webp');
      expect(minimap?.markers).toContainEqual(expect.objectContaining({ x: 139, y: 101, name: 'Guard (Land of Trials)' }));
      expect(minimap?.markers.filter(m => m.kind === 2).map(m => m.name)).toEqual(['Lorencia', 'Crywolf', 'Castle exit', 'Senior hall']);
    } finally {
      unregister();
    }
  });

  it('asks only for the files the version has', async () => {
    asked.length = 0;
    const minimap = await loadWorldMinimap(ENUM_WORLD.WD_0LORENCIA);

    expect(minimap?.markers).toEqual([]);
    expect(asked).toEqual(['World1/mini_map.OZT']);
  });
});
