import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { ExpansionWindow, ExpansionShortcut } from './expansionWindow';

vi.mock('@/modules/economy/economy', () => ({ Economy: { vaultOpen: false } }));

it('opens the extra slots with an expanded toggle in the draggable header', () => {
  const html = renderToStaticMarkup(<ExpansionWindow count={1} onMinimize={() => {}} onClose={() => {}}>extra slots</ExpansionWindow>);
  expect(html).toMatch(/<header[^>]*>.*<button[^>]+aria-expanded="true"[^>]*>−<\/button><\/header>/);
  expect(html).toContain('extra slots');
});

it('restores the minimized bag from an icon-only button in the inventory header', () => {
  const html = renderToStaticMarkup(<ExpansionShortcut onRestore={() => {}} />);
  expect(html).toMatch(/<button[^>]+aria-expanded="false"/);
  expect(html).toContain('expansion-bag-icon');
  expect(html.replace(/<[^>]+>/g, '')).toBe('');
});
