import { describe, expect, it } from 'vitest';
import { dueReminders } from './eventReminders';
import type { WorldSnapshot } from './worldSchedule';

describe('favorite event reminder', () => {
  it('uses server time and emits once per upcoming occurrence for selected events', () => {
    const row = { id: 'ChaosCastle', name: 'Chaos Castle', phase: 'Scheduled' as const, start: 450000, channel: null };
    const snapshot: WorldSnapshot = { serverTime: 100000, receivedAt: 100, rows: [row, { ...row, id: 'Other' }] };
    const favorites = { ChaosCastle: 0 };
    expect(dueReminders(snapshot, 50099, favorites)).toEqual([]);
    expect(dueReminders(snapshot, 50100, favorites)).toEqual([row]);
    const notified = { ChaosCastle: row.start };
    expect(dueReminders(snapshot, 55000, notified)).toEqual([]);
    expect(dueReminders(snapshot, 350100, favorites)).toEqual([]);
    expect(dueReminders({ ...snapshot, rows: [{ ...row, phase: 'Active' }] }, 50100, favorites)).toEqual([]);
    const next = { ...row, start: 520000 };
    expect(dueReminders({ ...snapshot, rows: [next] }, 120100, notified)).toEqual([next]);
  });
});
