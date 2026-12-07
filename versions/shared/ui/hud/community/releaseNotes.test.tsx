import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { ReleaseNotes } from './releaseNotes';

it.each([
  ['pt', 'Notas da versão', 'somem quando acabam'],
  ['en', 'Release notes', 'disappear when they end'],
  ['es', 'Notas de la versión', 'desaparecen al terminar'],
  ['de', 'Release notes', 'disappear when they end'],
])('offers the current release and its notes in %s', (language, title, note) => {
  const markup = renderToStaticMarkup(<ReleaseNotes language={language} />);
  expect(markup).toContain(`aria-label="${title} · alpha-1.2.6"`);
  expect(markup).toContain('<summary>alpha-1.2.5</summary>');
  expect(markup).toContain(title);
  expect(markup).toContain(note);
  expect(markup).toContain('aria-haspopup="dialog"');
  expect(markup).toContain('<dialog');
});
