import { describe, expect, it } from 'vitest';
import { expansionPlacement } from './expansionPlacement';

const viewport = { width: 1100, height: 700 };
const size = { width: 190, height: 290 };
const bag = { left: 840, right: 1030, top: 90, bottom: 519 };
describe('the unlocked inventory beside the bag', () => {
  it('starts alongside the visible bag, including a bag moved to the left edge', () => {
    expect(expansionPlacement(bag, [], size, viewport)).toEqual({ left: 644, top: 90 });
    expect(expansionPlacement({ ...bag, left: 4, right: 194 }, [], size, viewport).left).toBe(200);
  });
  it('leaves the vault accessible and clamps to the bottom edge', () => {
    const vault = { left: 535, right: 835, top: 80, bottom: 470 };
    expect(expansionPlacement(bag, [vault], size, viewport).left).toBe(339);
    expect(expansionPlacement({ ...bag, top: 550 }, [], size, viewport).top).toBe(410);
  });
});
