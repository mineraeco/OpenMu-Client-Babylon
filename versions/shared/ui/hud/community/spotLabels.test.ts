import { expect, it } from 'vitest';
import { spotLabels } from './spotLabels';

const spot = (monster: number, name: string) => ({ map: 0, x: 1, y: 1, monster, name, level: 10 });

it('letters a monster with more than one spot on the map', () => {
  expect(spotLabels([spot(1, 'Hound'), spot(2, 'Giant'), spot(1, 'Hound'), spot(1, 'Hound')]))
    .toEqual(['Hound - A', 'Giant', 'Hound - B', 'Hound - C']);
});
