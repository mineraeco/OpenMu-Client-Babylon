import { expect, it } from 'vitest';
import { groupDestinations } from './destinationGroups';

it('keeps the first map order and reunites its floors regardless of level or translated name', () => {
  const row = (name: string, gate: number, reqLevel: number) => ({ entry: { name, gate, reqLevel } });
  const rows = [row('Atlans', 0, 70), row('Lost Tower', 1, 50), row('Deep sea', 2, 90), row('Lost Tower 2', 3, 55)];
  expect(groupDestinations(rows, [{ map: 7 }, { map: 4 }, { map: 7 }, { map: 4 }]))
    .toEqual([[rows[0], rows[2]], [rows[1], rows[3]]]);
});

it('groups numbered zones of the same region even when they use different worlds', () => {
  const rows = ['Karutan 1', 'Vulcanus', 'Karutan 2'].map((name, gate) => ({ entry: { name, gate } }));
  expect(groupDestinations(rows, [{ map: 80 }, { map: 63 }, { map: 81 }]))
    .toEqual([[rows[0], rows[2]], [rows[1]]]);
});
