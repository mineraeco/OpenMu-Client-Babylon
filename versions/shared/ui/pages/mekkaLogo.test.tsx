import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, expect, it, vi } from 'vitest';
import { MekkaLogo } from './mekkaLogo';

afterEach(() => vi.unstubAllGlobals());

it.each(['mekkamu.online', 'www.mekkamu.online'])('renders the Mekka logo on %s', hostname => {
  vi.stubGlobal('location', { hostname });
  const html = renderToStaticMarkup(<MekkaLogo className="site-brand" />);
  expect(html).toContain('alt="Mekka Mu Online"');
  expect(html).toContain('class="site-brand"');
  expect(html).toContain('mekka-mu-online-classica.png');
});

it('leaves other servers unbranded', () => {
  vi.stubGlobal('location', { hostname: 'example.org' });
  expect(renderToStaticMarkup(<MekkaLogo />)).toBe('');
});

it.each(['localhost', '127.0.0.1'])('uses the branded mark on a local community entry at %s', hostname => {
  vi.stubGlobal('location', { hostname });
  expect(renderToStaticMarkup(<MekkaLogo />)).toBe('');
  expect(renderToStaticMarkup(<MekkaLogo allowLocal />)).toContain('alt="Mekka Mu Online"');
});
