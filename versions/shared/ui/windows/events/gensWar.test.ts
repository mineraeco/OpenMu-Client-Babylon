import { describe, expect, it } from 'vitest';
import { duprianShare } from './gensWar';

describe('gens war bar', () => {
  it('starts in the middle and pushes into the side of the gens that is losing', () => {
    expect(duprianShare({ week: { duprian: 0, vanert: 0 } })).toBe(0.5);
    expect(duprianShare({ week: { duprian: 30, vanert: 10 } })).toBe(0.75);
    expect(duprianShare({ week: { duprian: 0, vanert: 5 } })).toBe(0);
  });
});
