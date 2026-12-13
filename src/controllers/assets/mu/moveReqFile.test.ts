import { expect, it } from 'vitest';
import { withMekkaRows, type MoveReqEntry } from './moveReqFile';

const row = (index: number, name: string): MoveReqEntry => ({ index, name, alias: name, reqLevel: 280, reqMaxLevel: 0, zen: 15000, gate: 287 });

it('names Raklion and adds Raklion2 right after it', () => {
  const rows = withMekkaRows([row(47, 'Karutan2'), row(34, 'LaCleon'), row(33, 'PeaceSwamp')]);
  expect(rows.map(r => r.name)).toEqual(['Karutan2', 'Raklion', 'Raklion2', 'PeaceSwamp']);
  expect(rows[2]).toMatchObject({ index: 49, alias: 'Raklion2', reqLevel: 280, zen: 15000, gate: 287 });
});
