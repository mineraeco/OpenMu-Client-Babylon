import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { ReleaseNotes } from './releaseNotes';

it.each([
  ['pt', 'Notas da versão', 'FREE 0h, Bronze 2h, Prata 5h e Gold 8h'],
  ['en', 'Release notes', 'FREE 0h, Bronze 2h, Silver 5h and Gold 8h'],
  ['es', 'Notas de la versión', 'FREE 0h, Bronce 2h, Plata 5h y Gold 8h'],
  ['de', 'Release notes', 'FREE 0h, Bronze 2h, Silver 5h and Gold 8h'],
])('offers the current release and its notes in %s', (language, title, note) => {
  const markup = renderToStaticMarkup(<ReleaseNotes language={language} />);
  expect(markup).toContain(`aria-label="${title} · alpha-1.3.0"`);
  expect(markup).toContain('<summary>alpha-1.2.9</summary>');
  expect(markup).toContain(title);
  expect(markup).toContain(note);
  expect(markup).toContain('aria-haspopup="dialog"');
  expect(markup).toContain('<dialog');
});
