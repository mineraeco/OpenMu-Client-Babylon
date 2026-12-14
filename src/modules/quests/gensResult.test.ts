import { expect, it } from 'vitest';
import { gensResultLine } from './gensResult';

it('says why a gens steward refused, instead of a bare code', () => {
  expect(gensResultLine('join', 4)).toContain('The gens is chosen by your guild master');
  expect(gensResultLine('leave', 4)).toContain('The gens is chosen by your guild master');
  expect(gensResultLine('leave', 2)).toContain('A guild master cannot leave the gens');
  expect(gensResultLine('reward', 3)).toContain('Your inventory is full');
});

it('keeps the number of a code without its own text', () => {
  expect(gensResultLine('join', 9)).toMatch(/\(9\)$/);
});
