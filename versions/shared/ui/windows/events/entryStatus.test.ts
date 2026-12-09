import { expect, it } from 'vitest';
import { entryStatus } from './entryStatus';
import type { WorldSnapshot } from '@/modules/events/worldSchedule';

const snapshot = (rows: WorldSnapshot['rows']): WorldSnapshot => ({ rows, serverTime: 0, receivedAt: 0, offsetMinutes: 0 });

it('says when the event at the NPC opens, or that it is open or busy', () => {
  const schedule = snapshot([
    { id: 'Doppelganger', name: '', phase: 'Scheduled', start: 125_000, channel: null },
    { id: 'ImperialGuardian', name: '', phase: 'Active', start: null, channel: null },
    { id: 'DevilSquare', name: '', phase: 'Open', start: null, channel: null },
    { id: 'BloodCastle', name: '', phase: 'Active', start: null, channel: null },
  ]);
  expect(entryStatus('Doppelganger', schedule, 0)).toEqual({ text: 'Opens in 00:02:05', open: false });
  expect(entryStatus('ImperialGuardian', schedule, 0).text).toBe('A party is inside');
  expect(entryStatus('DevilSquare', schedule, 0)).toEqual({ text: 'Open now', open: true });
  expect(entryStatus('BloodCastle', schedule, 0).text).toBe('In progress');
});
