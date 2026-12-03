import { describe, expect, it } from 'vitest';
import { decodeWorldSchedule, featuredWorldEvents, remainingClock, serverClock } from './worldSchedule';

function frame(rows: unknown, serverTime = 60_000, request = 17, offset?: number) {
  const body = new TextEncoder().encode(JSON.stringify(rows));
  const headerSize = offset === undefined ? 12 : 14;
  const buffer = new Uint8Array(body.length + headerSize);
  const header = new DataView(buffer.buffer);
  header.setUint32(0, request, true);
  header.setBigInt64(4, BigInt(serverTime), true);
  if (offset !== undefined) header.setInt16(12, offset, true);
  buffer.set(body, headerSize);
  return buffer;
}

describe('live world schedule', () => {
  it('uses elapsed time from the channel snapshot, including long weekly countdowns', () => {
    const rows = [{ id: 'CastleSiege', name: '', phase: 'Scheduled', start: 60_000 + 90061000, channel: null }];
    const snapshot = decodeWorldSchedule(frame(rows), 17, 1000);
    if (!snapshot) throw new Error('Missing snapshot');
    expect(remainingClock(rows[0].start, snapshot, 1000)).toBe('1d 01:01:01');
    expect(remainingClock(rows[0].start, snapshot, 2000)).toBe('1d 01:01:00');
    expect(remainingClock(rows[0].start, snapshot, 90062000)).toBeNull();
  });

  it('accepts signed channel offsets and keeps legacy replies in UTC', () => {
    const extended = frame([], 60_000, 17, -180);
    expect(decodeWorldSchedule(extended, 17, 500, true)?.offsetMinutes).toBe(-180);
    expect(decodeWorldSchedule(frame([]), 17, 500)?.offsetMinutes).toBe(0);
    expect(decodeWorldSchedule(extended.subarray(0, 13), 17, 500, true)).toBeNull();
    expect(decodeWorldSchedule(frame([], 60_000, 17, 900), 17, 500, true)).toBeNull();
  });

  it('preserves server-confirmed active and on-demand states and rejects old replies', () => {
    const rows = ['Active', 'Ticket', 'Eggs'].map((phase, i) => ({ id: String(i), name: '', phase, start: null, channel: null }));
    expect(decodeWorldSchedule(frame(rows), 17, 0)?.rows).toEqual(rows);
    expect(decodeWorldSchedule(frame(rows), 18, 0)).toBeNull();
    expect(decodeWorldSchedule(frame([{ ...rows[0], start: 'broken' }]), 17, 0)).toBeNull();
  });
});

it('features at most two fixed events, live first, using the server clock', () => {
  const row = (id: string, start: number | null, phase: 'Scheduled' | 'Active', fixed = true) =>
    ({ id, name: id, phase, start, fixedSchedule: fixed, channel: null });
  const snapshot = { receivedAt: 10, serverTime: 1000, rows: [
    row('boss', null, 'Active', false), row('late', 301001, 'Scheduled'),
    row('soon', 301000, 'Scheduled'), row('past', 999, 'Scheduled'),
    row('live', null, 'Active'), row('sooner', 1001, 'Scheduled'),
  ] };
  expect(featuredWorldEvents(snapshot, 10).map(x => x.id)).toEqual(['live', 'sooner']);
  expect(featuredWorldEvents(snapshot, 12).map(x => x.id)).toEqual(['live', 'soon']);
});

it('displays the channel clock across midnight in its own UTC offset', () => {
  const snapshot = { rows: [], receivedAt: 500, serverTime: Date.UTC(2026, 11, 3, 2, 59, 59), offsetMinutes: -180 };
  expect(serverClock(snapshot, 500)).toBe('23:59:59');
  expect(serverClock(snapshot, 1500)).toBe('00:00:00');
  expect(serverClock({ ...snapshot, offsetMinutes: 0 }, 1500)).toBe('03:00:00');
});
