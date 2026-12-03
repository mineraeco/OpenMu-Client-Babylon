import { describe, expect, it } from 'vitest';
import { canStackInventoryItem } from './potionStack';

describe('potion stack moves', () => {
  const source = { group: 14, num: 3, durability: 2 };
  it('allows a partial merge at 254 and refuses a full stack', () => {
    expect(canStackInventoryItem(source, { ...source, durability: 254 })).toBe(true);
    expect(canStackInventoryItem(source, { ...source, durability: 255 })).toBe(false);
  });

  it('keeps different potions, siege potion levels and jewels separate', () => {
    expect(canStackInventoryItem(source, { ...source, num: 2 })).toBe(false);
    expect(canStackInventoryItem({ ...source, num: 7 }, { ...source, num: 7, lvl: 1 })).toBe(false);
    expect(canStackInventoryItem({ ...source, num: 13 }, { ...source, num: 13 })).toBe(false);
  });
});

it('merges only siege signs of the same variant and respects the five-piece Kundun stack', () => {
  const sign = { group: 14, num: 21, lvl: 3 };
  expect(canStackInventoryItem(sign, { ...sign, durability: 254 })).toBe(true);
  expect(canStackInventoryItem(sign, { ...sign, durability: 255 })).toBe(false);
  expect(canStackInventoryItem({ ...sign, lvl: 0 }, { ...sign, lvl: 0 })).toBe(false);
  const symbol = { group: 14, num: 29, lvl: 6 };
  expect(canStackInventoryItem(symbol, { ...symbol, durability: 4 })).toBe(true);
  expect(canStackInventoryItem(symbol, { ...symbol, durability: 5 })).toBe(false);
  expect(canStackInventoryItem(symbol, { ...symbol, lvl: 5 })).toBe(false);
});
