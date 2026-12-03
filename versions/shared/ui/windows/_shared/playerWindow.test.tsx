import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { PlayerWindow } from './playerWindow';

describe('player window theme', () => {
  function render(community: boolean) {
    return renderToStaticMarkup(<PlayerWindow id="guild-window" column={2} community={community}
      label="Guild" className="guild-window" height={180} onClose={() => {}}>Guild members</PlayerWindow>);
  }

  it('places the close control and content inside the modern, viewport-bounded dialog', () => {
    const html = render(true);
    expect(html).toContain('role="dialog"');
    expect(html).toContain('player-window-header');
    expect(html).toContain('type="button"');
    expect(html).toContain('100vw');
    expect(html).toContain('height:180px');
    expect(html).toContain('Guild members');
  });

  it('keeps the original frame and dimensions on a classic world', () => {
    const html = render(false);
    expect(html).not.toContain('player-window-header');
    expect(html).toContain('height:429px');
    expect(html).toContain('Guild members');
  });
});
