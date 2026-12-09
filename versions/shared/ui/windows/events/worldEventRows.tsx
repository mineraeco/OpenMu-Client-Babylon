import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { observer } from 'mobx-react-lite';
import { i18n, t } from '@/i18n';
import { LocalStorage } from '@/core/localStorage';
import { Notices } from '@/modules/chat/notices';
import { Social } from '@/modules/social/social';
import { dueReminders, loadFavorites, type EventFavorites } from '@/modules/events/eventReminders';
import { RailWindow } from '../../hud/community/railWindow';
import { events } from '@/modules/events';
import { featuredWorldEvents, remainingClock, serverClock, watchWorldSchedule, type WorldEventRow, type WorldSnapshot } from '@/modules/events/worldSchedule';

const names: Record<string, string> = {
  BloodCastle: 'Blood Castle', DevilSquare: 'Devil Square', ChaosCastle: 'Chaos Castle', IllusionTemple: 'Illusion Temple',
  Kanturu: 'Kanturu', Crywolf: 'Crywolf', CastleSiege: 'Castle Siege', Raklion: 'Raklion / Selupan',
  ImperialGuardian: 'Imperial Guardian', Doppelganger: 'Doppelganger', LuckyCoins: 'Lucky Coins', GoldenArcher: 'Golden Archer',
  '06d18a9e-2919-4c17-9dbc-6e4f7756495c': 'Golden Invasion',
  '548a76cc-242c-441c-bc9d-6c22745a2d72': 'Red Dragon Invasion',
  '4b5d0f55-5b26-4447-b9c0-c272e5d0a141': 'White Wizard Invasion',
  '6542e452-9780-45b8-85ae-4036422e9a6e': 'Happy Hour',
};

const entrances: Partial<Record<string, () => void>> = {
  BloodCastle: () => events.openBloodCastle(), DevilSquare: () => events.openDevilSquare(),
  ChaosCastle: () => events.askChaosCastleOpening(),
};

function order(row: WorldEventRow) {
  if (row.phase === 'Active' || row.phase === 'Open') return 0;
  return row.start === null ? 2 : 1;
}

function status(row: WorldEventRow, schedule: WorldSnapshot, now: number) {
  switch (row.phase) {
    case 'Active': return t(/^(Kundun[1-7]|Erohim)$/.test(row.id) ? 'worldEvents.alive' : 'worldEvents.active');
    case 'Open': return `${t('worldEvents.active')} · ${t('event.timerOpen')}`;
    case 'Eggs': return row.eggs != null && row.eggs > 0 ? t('worldEvents.eggsReady', { count: row.eggs }) : t('worldEvents.eggs');
    case 'Ticket': return t('worldEvents.ticket');
    case 'Available': return t('worldEvents.available');
    case 'Registration': return t('worldEvents.registration');
    case 'Scheduled': return row.start === null ? t('worldEvents.unscheduled') : remainingClock(row.start, schedule, now) ?? '…';
  }
}

export const WorldEventRows = observer(function WorldEventRows({ scope, open, onClose, host }: {
  scope: string; open: boolean; onClose: () => void; host: HTMLElement | null;
}) {
  const key = 'mu_event_favorites:' + scope;
  const [favorites, setFavorites] = useState(() => loadFavorites(key));
  const latest = useRef(favorites);
  const [schedule, setSchedule] = useState<WorldSnapshot | null>(null);
  const [now, setNow] = useState(() => performance.now());
  const watching = !!host || open || Object.keys(favorites).length > 0;
  function save(next: EventFavorites) {
    latest.current = next;
    LocalStorage.save(key, JSON.stringify(next));
    setFavorites(next);
  }
  function toggle(id: string) {
    const next = { ...latest.current };
    if (Object.hasOwn(next, id)) delete next[id];
    else next[id] = 0;
    save(next);
  }
  useEffect(() => {
    if (!watching) return;
    const stop = watchWorldSchedule(snapshot => {
      if (snapshot) {
        snapshot.rows.sort((a, b) => order(a) - order(b) || (a.start ?? Infinity) - (b.start ?? Infinity)
          || (names[a.id] ?? a.name).localeCompare(names[b.id] ?? b.name));
      }
      setNow(performance.now());
      setSchedule(snapshot);
    });
    const timer = window.setInterval(() => setNow(performance.now()), 1000);
    return () => { stop(); window.clearInterval(timer); };
  }, [watching]);
  useEffect(() => {
    if (!watching || !schedule) return;
    const due = dueReminders(schedule, now, latest.current);
    if (!due.length) return;
    const next = { ...latest.current };
    for (const row of due) {
      const minutes = Math.ceil((row.start - schedule.serverTime - now + schedule.receivedAt) / 60000);
      const message = t('serverMessage.miniGameStartsInMinutes', { 0: names[row.id] ?? row.name, 1: minutes });
      Notices.create(message);
      Social.systemMessage(message);
      next[row.id] = row.start;
    }
    latest.current = next;
    LocalStorage.save(key, JSON.stringify(next));
    setFavorites(next);
  }, [schedule, now, key, watching, favorites]);
  const preview = host && schedule && createPortal(featuredWorldEvents(schedule, now).map(row =>
    <div key={row.id}><strong>{names[row.id] ?? row.name}</strong><small>{status(row, schedule, now)}</small></div>
  ), host);
  if (!open) return preview;
  return <>{preview}<RailWindow id="community-events" title={t('gm.section.events')} onClose={onClose}
    caption={schedule && <span className="event-server-clock">{t('worldEvents.serverTime')} <time>{serverClock(schedule, now)}</time></span>}>
    <p className="event-reminder-hint"><span aria-hidden="true">☆</span> {t('worldEvents.remind')}</p>
    {!schedule?.rows.length ? <p className="world-event-message" role="status">
      {schedule ? t('worldEvents.none') : t('quest.waitingServer')}
    </p> : <div className="world-event-scroll" onWheel={e => e.stopPropagation()} tabIndex={0} aria-label={t('gm.section.events')}>
    <ul>{schedule.rows.map(row => {
      const start = row.start === null ? undefined : new Date(row.start);
      const open = row.phase === 'Open' ? entrances[row.id] : undefined;
      const content = <>
        <span className="world-event-name">{names[row.id] ?? row.name}
          {row.channel !== null && <small>{t('friends.server', { server: row.channel })}</small>}
        </span>
        <span className="world-event-status">{status(row, schedule, now)}
          {row.id === 'Raklion' && start && <small>{start.toLocaleTimeString(i18n.language, { hour: '2-digit', minute: '2-digit' })}</small>}</span>
      </>;
      return <li key={row.id} data-phase={row.phase} data-event={row.id} title={start?.toLocaleString(i18n.language)}>
        {(['Ticket', 'Available', 'Registration'].includes(row.phase) && !Object.hasOwn(favorites, row.id)) ? <span className="favorite-space" /> :
          <button className="event-favorite" type="button" aria-pressed={Object.hasOwn(favorites, row.id)}
            aria-label={`${names[row.id] ?? row.name} · ${t('worldEvents.remind')}`} onClick={() => toggle(row.id)}>
            {Object.hasOwn(favorites, row.id) ? '★' : '☆'}
          </button>}
        {open ? <button type="button" onClick={open}>{content}</button> : <div>{content}</div>}
      </li>;
    })}</ul>
  </div>}
  </RailWindow></>;
});
