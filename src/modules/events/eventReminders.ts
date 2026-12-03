import { LocalStorage } from '@/core/localStorage';
import type { WorldEventRow, WorldSnapshot } from './worldSchedule';

/** Each favorite retains the start time of its last in-game notice across window closes and relogs. */
export type EventFavorites = Record<string, number>;
export function loadFavorites(key: string): EventFavorites {
  try {
    const data: unknown = JSON.parse(LocalStorage.load(key) ?? '{}');
    if (data && typeof data === 'object' && !Array.isArray(data)) {
      return Object.fromEntries(Object.entries(data).filter(([, value]) => Number.isSafeInteger(value)));
    }
  } catch { /* A damaged preference should not disable the schedule. */ }
  return {};
}

export function dueReminders(snapshot: WorldSnapshot, now: number, favorites: EventFavorites) {
  const utc = snapshot.serverTime + now - snapshot.receivedAt;
  return snapshot.rows.filter((row): row is WorldEventRow & { start: number } => {
    if (!Object.hasOwn(favorites, row.id) || row.phase !== 'Scheduled' || row.start === null) return false;
    const remaining = row.start - utc;
    // Live estimates can move slightly as the server refreshes an event timer.
    return remaining > 0 && remaining <= 300000 && (favorites[row.id] === 0 || Math.abs(row.start - favorites[row.id]) > 5000);
  });
}
