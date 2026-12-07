import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { ReleaseNotes } from './releaseNotes';

it.each([
  ['pt', 'Notas da versão', 'mapa de cada membro'],
  ['en', 'Release notes', 'each member&#x27;s map'],
  ['es', 'Notas de la versión', 'mapa de cada miembro'],
  ['de', 'Release notes', 'each member&#x27;s map'],
])('offers the current release and its notes in %s', (language, title, note) => {
  const markup = renderToStaticMarkup(<ReleaseNotes language={language} />);
  expect(markup).toContain(`aria-label="${title} · alpha-1.2.3"`);
  expect(markup).toContain('<summary>alpha-1.2.2</summary>');
  expect(markup).toContain(title);
  expect(markup).toContain(note);
  expect(markup).toContain('aria-haspopup="dialog"');
  expect(markup).toContain('<dialog');
});
