import { useEffect, useState } from 'react';
import { observer } from 'mobx-react-lite';
import { t } from '@/i18n';
import { remainingClock, watchWorldSchedule, type WorldSnapshot } from '@/modules/events/worldSchedule';

/**
 * MekkaMU: the line at the entry NPC (Lugard, Jerint, Charon, the Archangel's Messenger) that says whether the event is
 * open, running, or how long until it opens, from the same world schedule as the Events window.
 */
export function entryStatus(id: string, schedule: WorldSnapshot | null, now: number): { text: string; open: boolean } {
  const row = schedule?.rows.find(r => r.id === id);
  if (!schedule) return { text: t('quest.waitingServer'), open: false };
  if (!row) return { text: t('worldEvents.unscheduled'), open: false };
  switch (row.phase) {
    case 'Open': case 'Ticket': case 'Available': return { text: t('entryStatus.open'), open: true };
    case 'Active': return { text: t(id === 'Doppelganger' || id === 'ImperialGuardian' ? 'entryStatus.busy' : 'entryStatus.running'), open: false };
    default: {
      const left = row.start === null ? null : remainingClock(row.start, schedule, now);
      return left ? { text: t('entryStatus.opensIn', { time: left }), open: false } : { text: t('worldEvents.unscheduled'), open: false };
    }
  }
}

export const EntryStatus = observer(function EntryStatus({ id }: { id: string }) {
  const [schedule, setSchedule] = useState<WorldSnapshot | null>(null);
  const [now, setNow] = useState(() => performance.now());
  useEffect(() => {
    // A failed request clears the snapshot; keep the last answer on screen until the next one.
    const stop = watchWorldSchedule(snapshot => snapshot && setSchedule(snapshot));
    const timer = window.setInterval(() => setNow(performance.now()), 1000);
    return () => { stop(); window.clearInterval(timer); };
  }, []);
  const status = entryStatus(id, schedule, now);
  return <p className={status.open ? 'event-entry-status is-open' : 'event-entry-status'} role="status">{status.text}</p>;
});
