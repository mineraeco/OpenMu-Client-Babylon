import { expect, it } from 'vitest';
import { spotKey, spotLabels, spotLabelsByKey, spotMapName } from './spotLabels';

const spot = (monster: number, name: string, map = 0, x = 1) => ({ map, x, y: 1, monster, name, level: 10 });

it('letters a monster with more than one spot on the map', () => {
  expect(spotLabels([spot(1, 'Hound'), spot(2, 'Giant'), spot(1, 'Hound'), spot(1, 'Hound')]))
    .toEqual(['Hound - A', 'Giant', 'Hound - B', 'Hound - C']);
});

it('letters each map on its own for the favorites', () => {
  const labels = spotLabelsByKey([spot(1, 'Hound', 0, 1), spot(1, 'Hound', 0, 2), spot(1, 'Hound', 3, 1)]);
  expect(labels.get(spotKey({ map: 0, x: 2, y: 1 }))).toBe('Hound - B');
  expect(labels.get(spotKey({ map: 3, x: 1, y: 1 }))).toBe('Hound');
});

it('names the maps as the Move window does', () => {
  expect(spotMapName(38, 'Kanturu_III')).toBe('Kanturu Relics');
  expect(spotMapName(57, 'LaCleon')).toBe('Raklion');
  expect(spotMapName(99, 'Somewhere')).toBe('Somewhere');
  expect(spotMapName(99)).toBe('Map 99');
});
