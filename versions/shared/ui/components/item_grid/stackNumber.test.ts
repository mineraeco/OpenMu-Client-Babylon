import { describe, expect, it } from 'vitest';
import { stackNumberAt } from './stackNumber';

// RenderNumberOfItem: RenderNumber(x + width - 6, y + 1, count) (NewUIInventoryCtrl.cpp:1531-1583).
describe('stackNumberAt', () => {
  it("centres the count 6 px in from the item's right edge, 1 px down", () => {
    expect(stackNumberAt({ group: 14, num: 3, durability: 7 }, 20)).toEqual({ value: 7, x: 14, y: 1 });
  });

  it('leaves the quantity to the numbered jewel artwork', () => {
    for (const num of [30, 31, 136, 137, 138, 139, 140, 141, 142, 143]) {
      for (const lvl of [0, 1, 2]) expect(stackNumberAt({ group: 12, num, lvl }, 20)).toBeNull();
    }
  });

  it('fits three digits in a single inventory square', () => {
    expect(stackNumberAt({ group: 14, num: 3, durability: 255 }, 20)).toEqual({ value: 255, x: 10, y: 1 });
  });

  it('draws nothing for a single piece or an item that does not stack', () => {
    expect(stackNumberAt({ group: 14, num: 3, durability: 1 }, 20)).toBeNull();
    expect(stackNumberAt({ group: 0, num: 0, durability: 30 }, 20)).toBeNull();
  });
});

it('shows the Castle Siege mark quantity for stacked signs', () => {
  expect(stackNumberAt({ group: 14, num: 21, lvl: 3, durability: 10 }, 20)?.value).toBe(10);
  expect(stackNumberAt({ group: 14, num: 21, lvl: 0, durability: 10 }, 20)).toBeNull();
});

it('counts the Suspicious Scrap of Paper and the Sign of Dimensions out of five', () => {
  expect(stackNumberAt({ group: 14, num: 101, durability: 3 }, 20)?.value).toBe(3);
  expect(stackNumberAt({ group: 14, num: 110, durability: 5 }, 20)?.value).toBe(5);
});
