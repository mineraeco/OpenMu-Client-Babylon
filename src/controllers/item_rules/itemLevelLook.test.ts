import { describe, expect, it } from 'vitest';
import { itemLevelName } from './itemLevelLook';
import { itemIconUrl } from '../assets/itemIconPack';

const POTION = 14;
const BOX_OF_LUCK = 11;

const name = (lvl: number) => itemLevelName(POTION, BOX_OF_LUCK, lvl, 'Box of Luck');
const icon = (lvl: number) => itemIconUrl({ group: POTION, num: BOX_OF_LUCK, lvl });

describe('Box of Luck by level', () => {
  it('names each level as the item it is', () => {
    expect(name(0)).toBe('Box of Luck');
    expect(name(1)).toBe('Star of Sacred Birth');
    expect(name(6)).toBe('Gold Medal');
    expect(name(13)).toBe('Heart of Dark Lord');
    expect(name(15)).toBe('Red Lucky Pouch');
  });

  it('counts the Box of Kundun from +1 at level 8', () => {
    expect(name(8)).toBe('Box of Kundun +1');
    expect(name(12)).toBe('Box of Kundun +5');
  });

  it('keeps the box and its level where the original has no other name', () => {
    expect(name(4)).toBe('Box of Luck +4');
  });

  it('draws each level with its own icon, not the pack tint', () => {
    expect(icon(0)).toBe('/items/item_14_11_0.png');
    for (const lvl of [1, 2, 4, 8, 10, 12, 14]) {
      expect(icon(lvl)).toBe(`/items/item_14_11_${lvl}.png`);
    }
  });
});

it('names only the two starter rings by their opening level', () => {
  expect(itemLevelName(13, 20, 1, 'Wizard Ring')).toBe('Ring of Warrior (40)');
  expect(itemLevelName(13, 20, 2, 'Wizard Ring')).toBe('Ring of Warrior (80)');
  expect(itemLevelName(13, 20, 0, 'Wizard Ring')).toBe('Wizard Ring');
});

it('names the mount spirits and the Castle Siege sign by variant', () => {
  expect(itemLevelName(13, 31, 0, 'Spirit')).toBe('Spirit of Dark Horse');
  expect(itemLevelName(13, 31, 1, 'Spirit')).toBe('Spirit of Dark Raven');
  expect(itemLevelName(14, 21, 3, 'Rena')).toBe('Sign of Lord');
  expect(itemLevelName(14, 21, 0, 'Rena')).toBe('Rena');
});

it("shows the Crest of Monarch's name and icon only at feather level one", () => {
  expect(itemLevelName(13, 14, 0, "Loch's Feather")).toBe("Loch's Feather");
  expect(itemLevelName(13, 14, 1)).toBe('Crest of Monarch');
});

it('names each Orb of Summoning by the creature it calls', () => {
  expect(itemLevelName(12, 11, 0, 'Orb of Summoning')).toBe('Orb of Goblin');
  expect(itemLevelName(12, 11, 1, 'Orb of Summoning')).toBe('Orb of Stone Golem');
  expect(itemLevelName(12, 11, 5, 'Orb of Summoning')).toBe('Orb of Bali');
  expect(itemLevelName(12, 11, 6, 'Orb of Summoning')).toBe('Orb of Soldier');
});

it('names a Seed Sphere without its level, which picks its bonus', () => {
  expect(itemLevelName(12, 127, 5, 'Seed Sphere (Wind) (Penta)')).toBe('Seed Sphere (Wind) (Penta)');
  expect(itemLevelName(12, 130, 2, 'Other')).toBe('Other +2');
});
