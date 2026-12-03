import { BaseClass } from '@/core/types';
import { describe, expect, it } from 'vitest';
import { matchesEquipmentFilters, emptyEquipmentFilters } from './filters';
import type { Listing } from './mockListings';

const listing = (group: number, num: number) => ({
  item: { group, num, lvl: 9, isExcellent: true, excellentFlags: 0x28 }, price: 300,
}) as Listing;

describe('market equipment filters', () => {
  it('combines class, exact upgrade, named Excellent options and inclusive Zen bounds', () => {
    const filter = { ...emptyEquipmentFilters, characterClass: 4, level: 9,
      excellent: ['item.exc.excellentDamage', 'item.exc.percent'], minPrice: '300', maxPrice: '300' };
    const sword = listing(0, 1);
    expect(matchesEquipmentFilters(sword, filter)).toBe(true);
    expect(matchesEquipmentFilters(sword, { ...filter, level: 8 })).toBe(false);
    expect(matchesEquipmentFilters(sword, { ...filter, minPrice: '301' })).toBe(false);
    expect(matchesEquipmentFilters(sword, { ...filter, maxPrice: '299' })).toBe(false);
    expect(matchesEquipmentFilters(sword, { ...filter, excellent: ['item.exc.zen'] })).toBe(false);
    expect(matchesEquipmentFilters({ ...sword, negotiate: true }, filter)).toBe(false);
    expect(matchesEquipmentFilters(listing(14, 13), { ...emptyEquipmentFilters, characterClass: 4 })).toBe(true);
    expect(matchesEquipmentFilters(listing(5, 0), { ...emptyEquipmentFilters, characterClass: 4 })).toBe(false);
  });
});

it('distinguishes armour, wings and weapon effects that use the same bit', () => {
  const armour = listing(7, 0);
  expect(matchesEquipmentFilters(armour, { ...emptyEquipmentFilters, excellent: ['item.exc.maxLife'] })).toBe(true);
  expect(matchesEquipmentFilters(armour, { ...emptyEquipmentFilters, excellent: ['item.exc.excellentDamage'] })).toBe(false);
  const wings = listing(12, 3);
  wings.item.wingOptions = 4;
  expect(matchesEquipmentFilters(wings, { ...emptyEquipmentFilters, excellent: ['item.wing.ignoreDefense'] })).toBe(true);
});

it('matches any selected family including promoted gear, while other equipment filters still apply', () => {
  const wizard = { ...emptyEquipmentFilters, classFamilies: [BaseClass.Wizard] };
  const three = { ...wizard, classFamilies: [BaseClass.Wizard, BaseClass.Elf, BaseClass.RageFighter] };
  expect(matchesEquipmentFilters(listing(12, 4), wizard)).toBe(true); // Soul Master wings
  expect(matchesEquipmentFilters(listing(12, 37), wizard)).toBe(true); // Grand Master wings
  expect(matchesEquipmentFilters(listing(12, 37), { ...emptyEquipmentFilters, characterClass: 0 })).toBe(false);
  expect(matchesEquipmentFilters(listing(5, 0), wizard)).toBe(true);
  expect(matchesEquipmentFilters(listing(12, 3), wizard)).toBe(false); // Muse Elf wings
  expect(matchesEquipmentFilters(listing(12, 3), three)).toBe(true);
  expect(matchesEquipmentFilters(listing(0, 35), three)).toBe(true); // Rage Fighter gloves
  expect(matchesEquipmentFilters(listing(0, 35), { ...three, level: 8 })).toBe(false);
  expect(matchesEquipmentFilters(listing(14, 13), three)).toBe(true);
  expect(matchesEquipmentFilters(listing(14, 13), emptyEquipmentFilters)).toBe(true);
});

it('keeps universal items for any class and checks class-bound pets and skill scrolls', () => {
  for (const base of [BaseClass.Wizard, BaseClass.Knight, BaseClass.Elf, BaseClass.MagicGladiator,
    BaseClass.DarkLord, BaseClass.Summoner, BaseClass.RageFighter]) {
    const filters = { ...emptyEquipmentFilters, classFamilies: [base] };
    for (const [group, num] of [[14, 13], [14, 3], [12, 30], [13, 8], [13, 0], [14, 23]]) {
      expect(matchesEquipmentFilters(listing(group, num), filters)).toBe(true);
    }
    expect(matchesEquipmentFilters(listing(13, 4), filters)).toBe(base === BaseClass.DarkLord);
    expect(matchesEquipmentFilters(listing(15, 17), filters)).toBe(base === BaseClass.Wizard);
  }
});
