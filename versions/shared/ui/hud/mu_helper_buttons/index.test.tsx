import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { runInAction } from 'mobx';
import { FIDELITY_CLASSIC, FIDELITY_DEFAULT, setFidelityChoice } from '@/controllers/fidelity';

vi.stubGlobal('location', { search: '', hostname: 'localhost', href: 'http://localhost/' });
const { serverSetting } = await import('@/modules/servers/serverManifest');
vi.mock('@/modules/servers/serverManifest', async importOriginal => ({
  ...await importOriginal<typeof import('@/modules/servers/serverManifest')>(),
  serverSetting: vi.fn().mockReturnValue(false),
}));
const { MuHelperButtons, nextLevelEta, helperUptime } = await import('.');
const { Ecs } = await import('@/ecs/current');

describe('the MU Helper HUD buttons (muHelperButtons)', () => {
  afterEach(() => {
    runInAction(() => {
      Ecs.world = null;
    });
    vi.mocked(serverSetting).mockReturnValue(false);
    setFidelityChoice(FIDELITY_DEFAULT, {});
  });

  it('shows Start and Settings in the world on Enhanced', () => {
    runInAction(() => {
      Ecs.world = { playerEntity: {} } as never;
    });
    const html = renderToStaticMarkup(<MuHelperButtons />);
    expect(html).toContain('Start helper');
    expect(html).toContain('Helper settings');
  });

  it('keeps the community controls available on Classic', () => {
    vi.mocked(serverSetting).mockReturnValue(true);
    setFidelityChoice(FIDELITY_CLASSIC, {});
    runInAction(() => { Ecs.world = { playerEntity: {} } as never; });
    const html = renderToStaticMarkup(<MuHelperButtons inline />);
    expect(html).toContain('Start helper');
    expect(html).toContain('Helper settings');
    expect(renderToStaticMarkup(<MuHelperButtons />)).toBe('');
  });

  it('draws nothing on Classic', () => {
    setFidelityChoice(FIDELITY_CLASSIC, {});
    runInAction(() => {
      Ecs.world = { playerEntity: {} } as never;
    });
    expect(renderToStaticMarkup(<MuHelperButtons />)).toBe('');
  });
});

describe('the time to the next level', () => {
  it('divides the gap to the next total by the pace, not the whole total', () => {
    // 36 M per minute and 3 M left of a 320 M total: five seconds, as the player saw.
    expect(nextLevelEta(36_000_000, { exp: 317_000_000, expToNextLvl: 320_000_000, charClass: 0, level: 300 })).toBe('0:05');
    expect(nextLevelEta(1_000_000, { exp: 0, expToNextLvl: 90_000_000, charClass: 0, level: 300 })).toBe('1h30');
  });

  it('shows nothing without experience coming in', () => {
    expect(nextLevelEta(0, { exp: 0, expToNextLvl: 100, charClass: 0, level: 1 })).toBeNull();
  });
});

describe('the helper time on', () => {
  it('shows minutes under an hour and hours past it', () => {
    expect(helperUptime(0, 65_000)).toBe('1:05');
    expect(helperUptime(0, 3_725_000)).toBe('1:02:05');
    expect(helperUptime(10_000, 0)).toBe('0:00');
  });
});
