import { describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  const g = globalThis as Record<string, unknown>;
  g.location ??= { href: 'http://localhost/', search: '', hostname: 'localhost', protocol: 'http:' };
});
import { mergeBuffValues } from './index';

describe('mergeBuffValues', () => {
  it('sums two power-ups of the same attribute into one line', () => {
    expect(mergeBuffValues([
      { name: 'Soul Barrier Damage Receive Decrement', value: 80.02, percent: true },
      { name: 'Soul Barrier Mana Toll Per Received Hit', value: 1714.46, percent: false },
      { name: 'Soul Barrier Mana Toll Per Received Hit', value: 857.23, percent: false },
    ])).toEqual([
      { name: 'Soul Barrier Damage Receive Decrement', value: 80.02, percent: true },
      { name: 'Soul Barrier Mana Toll Per Received Hit', value: 2571.69, percent: false },
    ]);
  });

  it('keeps a flat and a percent bonus of one attribute apart', () => {
    expect(mergeBuffValues([
      { name: 'Final Defense', value: 10, percent: false },
      { name: 'Final Defense', value: 5, percent: true },
    ])).toHaveLength(2);
  });
});
