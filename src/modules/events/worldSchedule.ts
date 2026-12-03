import type { InProcessApi } from '../_api/host';

const phases = ['Scheduled', 'Open', 'Active', 'Ticket', 'Eggs', 'Available', 'Registration'] as const;
export type WorldEventPhase = typeof phases[number];
export type WorldEventRow = { id: string; name: string; phase: WorldEventPhase; start: number | null; channel: number | null; fixedSchedule?: boolean; eggs?: number | null };
export type WorldSnapshot = { rows: WorldEventRow[]; serverTime: number; receivedAt: number; offsetMinutes?: number };

let channel: InProcessApi | undefined;
let serial = 0;

export function installWorldEvents(api?: InProcessApi): void {
  channel = api;
}

/** Decode a reply to this world session. The server clock advances using monotonic elapsed time. */
export function decodeWorldSchedule(bytes: Uint8Array, request: number, receivedAt: number, withOffset = false): WorldSnapshot | null {
  const headerSize = withOffset ? 14 : 12;
  if (bytes.byteLength < headerSize + 2) return null;
  const header = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (header.getUint32(0, true) !== request) return null;
  const serverTime = Number(header.getBigInt64(4, true));
  if (!Number.isSafeInteger(serverTime) || serverTime < 0) return null;
  let rows: unknown;
  try {
    rows = JSON.parse(new TextDecoder().decode(bytes.subarray(headerSize)));
  } catch {
    return null;
  }
  if (!Array.isArray(rows) || !rows.every(row =>
    row && typeof row.id === 'string' && typeof row.name === 'string' && phases.includes(row.phase) &&
    (row.start === null || Number.isSafeInteger(row.start)) && (row.channel === null || Number.isInteger(row.channel)))) return null;
  const offsetMinutes = withOffset ? header.getInt16(12, true) : 0;
  if (Math.abs(offsetMinutes) > 14 * 60) return null;
  return { rows, serverTime, receivedAt, offsetMinutes };
}

/** Wall time in the channel's configured zone, independent of the player's device clock. */
export function serverClock(snapshot: WorldSnapshot, now: number): string {
  const wallTime = snapshot.serverTime + now - snapshot.receivedAt + (snapshot.offsetMinutes ?? 0) * 60_000;
  return new Date(wallTime).toISOString().slice(11, 19);
}

/** Fixed-time activities only. Keep running events first, then the nearest opening. */
export function featuredWorldEvents(snapshot: WorldSnapshot, now: number): WorldEventRow[] {
  const utc = snapshot.serverTime + now - snapshot.receivedAt;
  const live = (row: WorldEventRow) => row.phase === 'Active' || row.phase === 'Open';
  return snapshot.rows.filter(row => row.fixedSchedule && (live(row) ||
    (row.phase === 'Scheduled' && row.start !== null && row.start > utc && row.start <= utc + 5 * 60_000)))
    .sort((a, b) => Number(live(b)) - Number(live(a)) || (a.start ?? Infinity) - (b.start ?? Infinity) || a.id.localeCompare(b.id))
    .slice(0, 2);
}

export function remainingClock(start: number, snapshot: WorldSnapshot, now: number): string | null {
  const seconds = Math.ceil((start - snapshot.serverTime - (now - snapshot.receivedAt)) / 1000);
  if (seconds <= 0) return null;
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor(seconds / 3600) % 24;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${days ? days + 'd ' : ''}${pad(hours)}:${pad(Math.floor(seconds / 60) % 60)}:${pad(seconds % 60)}`;
}

/** An unanswered request expires the displayed snapshot. A schedule alone cannot confirm an event has started. */
export function watchWorldSchedule(update: (snapshot: WorldSnapshot | null) => void): () => void {
  const api = channel;
  update(null);
  if (!api) return () => {};
  let request = 0;
  let withOffset = true;
  let confirmed = false;
  let timeout: number;
  const stop = api.onPacket(bytes => {
    const snapshot = decodeWorldSchedule(bytes, request, performance.now(), withOffset);
    if (!snapshot) return;
    confirmed = true;
    window.clearTimeout(timeout);
    update(snapshot);
  });
  const refresh = () => {
    window.clearTimeout(timeout);
    if (document.hidden) return;
    serial = (serial + 1) >>> 0;
    request = serial;
    const header = new DataView(new ArrayBuffer(withOffset ? 5 : 4));
    header.setUint32(0, request, true);
    if (withOffset) header.setUint8(4, 1);
    timeout = window.setTimeout(() => {
      // Older channels only accept the original four-byte request.
      if (!confirmed) withOffset = false;
      update(null);
    }, 4500);
    api.sendPacket(new Uint8Array(header.buffer));
  };
  const visible = () => {
    update(null);
    refresh();
  };
  refresh();
  const timer = window.setInterval(refresh, 5000);
  document.addEventListener('visibilitychange', visible);
  return () => {
    stop();
    document.removeEventListener('visibilitychange', visible);
    window.clearInterval(timer);
    window.clearTimeout(timeout);
  };
}
