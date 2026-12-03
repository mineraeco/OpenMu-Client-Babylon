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
const { MuHelperButtons } = await import('.');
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
