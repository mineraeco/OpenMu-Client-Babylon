import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { DurabilityBar } from './durabilityBar';

it('shows the current and maximum durability of Wind Armor +15, even at zero', () => {
  for (const durability of [77, 0]) {
    const html = renderToStaticMarkup(<DurabilityBar item={{ group: 8, num: 12, lvl: 15, durability }} />);
    expect(html).toContain('role="meter"');
    expect(html).toContain('aria-valuemax="79"');
    expect(html).toContain('aria-valuenow="' + durability + '"');
  }
});

it('omits quantities, crafting materials, timed equipment and unknown durability', () => {
  for (const item of [{ group: 4, num: 15 }, { group: 14, num: 13 }, { group: 13, num: 32 }, { group: 8, num: 12, expiresAt: 1 }]) {
    expect(renderToStaticMarkup(<DurabilityBar item={{ ...item, durability: 5 }} />)).toBe('');
  }
  expect(renderToStaticMarkup(<DurabilityBar item={{ group: 8, num: 12 }} />)).toBe('');
});
