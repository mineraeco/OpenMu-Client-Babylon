import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { ReleaseNotes } from './releaseNotes';

it.each([
  ['pt', 'Notas da versão', 'soma à sua taxa'],
  ['en', 'Release notes', 'adds to your rate'],
  ['es', 'Notas de la versión', 'se suma a tu tasa'],
  ['de', 'Release notes', 'adds to your rate'],
])('offers the current release and its notes in %s', (language, title, note) => {
  const markup = renderToStaticMarkup(<ReleaseNotes language={language} />);
  expect(markup).toContain(`aria-label="${title} · alpha-1.2.7"`);
  expect(markup).toContain('<summary>alpha-1.2.6</summary>');
  expect(markup).toContain(title);
  expect(markup).toContain(note);
  expect(markup).toContain('aria-haspopup="dialog"');
  expect(markup).toContain('<dialog');
});
