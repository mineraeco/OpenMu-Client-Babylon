import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { ReleaseNotes } from './releaseNotes';

it.each([
  ['pt', 'Notas da versão', 'custa 1.000.000 zen por Gemstone'],
  ['en', 'Release notes', 'costs 1,000,000 zen per Gemstone'],
  ['es', 'Notas de la versión', 'cuesta 1.000.000 zen por Gemstone'],
  ['de', 'Release notes', 'costs 1,000,000 zen per Gemstone'],
])('offers the current release and its notes in %s', (language, title, note) => {
  const markup = renderToStaticMarkup(<ReleaseNotes language={language} />);
  expect(markup).toContain(`aria-label="${title} · alpha-1.2.9"`);
  expect(markup).toContain('<summary>alpha-1.2.8</summary>');
  expect(markup).toContain(title);
  expect(markup).toContain(note);
  expect(markup).toContain('aria-haspopup="dialog"');
  expect(markup).toContain('<dialog');
});
