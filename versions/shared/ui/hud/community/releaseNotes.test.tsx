import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { ReleaseNotes } from './releaseNotes';

it.each([
  ['pt', 'Notas da versão', 'Conquistas: a aba atualiza'],
  ['en', 'Release notes', 'Achievements: the tab refreshes'],
  ['es', 'Notas de la versión', 'Logros: la pestaña'],
  ['de', 'Release notes', 'Achievements: the tab refreshes'],
])('offers the current release and its notes in %s', (language, title, note) => {
  const markup = renderToStaticMarkup(<ReleaseNotes language={language} />);
  expect(markup).toContain(`aria-label="${title} · alpha-1.4.10"`);
  expect(markup).toContain('<summary>alpha-1.4.2 <time');
  expect(markup).toContain(title);
  expect(markup).toContain(note);
  expect(markup).toContain('aria-haspopup="dialog"');
  expect(markup).toContain('<dialog');
});

it('links the WhatsApp group next to the version', () => {
  const markup = renderToStaticMarkup(<ReleaseNotes language="pt" />);
  expect(markup).toContain('href="https://chat.whatsapp.com/EVOAic3UZVLF2SlNsOE2SL"');
  expect(markup).toContain('aria-label="Grupo do MekkaMU no WhatsApp"');
  expect(markup).toContain('rel="noopener noreferrer"');
});
