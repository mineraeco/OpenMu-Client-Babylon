import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { ReleaseNotes } from './releaseNotes';

it.each([
  ['pt', 'Notas da versão', 'monstro mais próximo'],
  ['en', 'Release notes', 'nearest monster'],
  ['es', 'Notas de la versión', 'monstruo más cercano'],
  ['de', 'Release notes', 'nearest monster'],
])('offers the current release and its notes in %s', (language, title, note) => {
  const markup = renderToStaticMarkup(<ReleaseNotes language={language} />);
  expect(markup).toContain(`aria-label="${title} · alpha-1.2.1"`);
  expect(markup).toContain('<summary>alpha-1.2.0</summary>');
  expect(markup).toContain(title);
  expect(markup).toContain(note);
  expect(markup).toContain('aria-haspopup="dialog"');
  expect(markup).toContain('<dialog');
});
