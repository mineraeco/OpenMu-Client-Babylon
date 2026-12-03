import { runInAction } from 'mobx';
import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';

vi.hoisted(() => {
  const g = globalThis as Record<string, unknown>;
  g.location ??= { href: 'http://localhost/', search: '', hostname: 'localhost', protocol: 'http:' };
});

// The sprite art is fetched in the browser; here each frame names its file.
vi.mock('@/controllers/interface/components/mu_sprite', async importOriginal => ({
  ...(await importOriginal<object>()),
  MuSpriteFrame: ({ file }: { file: string }) => <i data-file={file} />,
}));

// Skills first: they keep the app import cycle in order (versions/shared/skills/readme.md).
await import('@versions/shared/skills/skillVisuals');
const { ServersPage } = await import('.');
const manifest = await import('@/modules/servers/serverManifest');
const services = await import('@/modules/servers/serverServices');
const { t } = await import('@/i18n');
const { Servers } = await import('@/modules/servers');

// CLoginMainWin (LoginMainWin.cpp:23-50): the Menu button at the bottom left of the server list.
describe('the server list', () => {
  it('offers in-game signup in the community picker when the world has a registration API', () => {
    const setting = vi.spyOn(manifest, 'serverSetting').mockReturnValue(true);
    const api = vi.spyOn(services, 'registerApiUrl').mockReturnValue('/api/register');
    try {
      expect(renderToStaticMarkup(<ServersPage />)).toContain(t('login.createAccount'));
      api.mockReturnValue('');
      expect(renderToStaticMarkup(<ServersPage />)).not.toContain(t('login.createAccount'));
    } finally {
      api.mockRestore();
      setting.mockRestore();
    }
  });
  it('carries the login screen Menu and Credit buttons and the deco', () => {
    const html = renderToStaticMarkup(<ServersPage />);
    for (const file of ['server_menu_b_all.OZT', 'server_credit_b_all.OZT', 'deco.OZT']) expect(html, file).toContain(`data-file="${file}"`);
  });

  it('shows the reported occupancy and disables only full channels in the community picker', () => {
    const setting = vi.spyOn(manifest, 'serverSetting').mockReturnValue(true);
    const previous = Servers.serverList;
    try {
      runInAction(() => { Servers.serverList = [{ ServerId: 0, LoadPercentage: 32 }, { ServerId: 1, LoadPercentage: 100 }]; });
      const html = renderToStaticMarkup(<ServersPage />);
      const channels = html.slice(html.indexOf('class="access-channels"')).split('</button>');
      expect(channels[0]).toContain('32%');
      expect(channels[0]).not.toContain('disabled');
      expect(channels[1]).toContain('100%');
      expect(channels[1]).toContain('disabled');
    } finally {
      runInAction(() => { Servers.serverList = previous; });
      setting.mockRestore();
    }
  });
});
