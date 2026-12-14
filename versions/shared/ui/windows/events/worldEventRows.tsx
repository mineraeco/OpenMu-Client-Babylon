import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { observer } from 'mobx-react-lite';
import { i18n, t, type TextKey } from '@/i18n';
import { LocalStorage } from '@/core/localStorage';
import { Notices } from '@/modules/chat/notices';
import { Social } from '@/modules/social/social';
import { dueReminders, loadFavorites, type EventFavorites } from '@/modules/events/eventReminders';
import { RailWindow } from '../../hud/community/railWindow';
import { events } from '@/modules/events';
import { GensWarBar, GensWarDetails, useGensWar } from './gensWar';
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

/** MekkaMU: the id of the gens war in the details pane; no event of the schedule has it. */
const GENS_WAR = 'gensWar';

/** MekkaMU: the width of the details pane, open next to the list after a click on an event. */
const DETAILS_WIDTH = 260;

/** MekkaMU: the window's three sections: events at set times, bosses, and events entered with a ticket or at an NPC. */
type Section = 'timed' | 'bosses' | 'entry';
const SECTIONS: readonly Section[] = ['timed', 'bosses', 'entry'];
const BOSSES = /^(Kundun[1-7]|Erohim|Medusa|Raklion)$/;
const ENTRY = new Set(['Doppelganger', 'ImperialGuardian', 'LuckyCoins', 'GoldenArcher']);
/** MekkaMU: ticket events with a cooldown after each game; a favorite is reminded before they reopen. */
const COOLDOWN = new Set(['Doppelganger', 'ImperialGuardian']);

function sectionOf(row: WorldEventRow): Section {
  if (BOSSES.test(row.id)) return 'bosses';
  if (ENTRY.has(row.id) || ['Ticket', 'Available', 'Registration'].includes(row.phase)) return 'entry';
  return 'timed';
}

/** MekkaMU: the key of the event's description, shown under its row on a click. */
const INFO_KEYS: Record<string, string> = {
  '06d18a9e-2919-4c17-9dbc-6e4f7756495c': 'GoldenInvasion',
  '548a76cc-242c-441c-bc9d-6c22745a2d72': 'RedDragon',
  '4b5d0f55-5b26-4447-b9c0-c272e5d0a141': 'WhiteWizard',
  '6542e452-9780-45b8-85ae-4036422e9a6e': 'HappyHour',
};

function infoText(row: WorldEventRow): string | null {
  const kundun = /^Kundun([1-7])$/.exec(row.id);
  if (kundun) return t('worldEvents.info.Kundun', { floor: kundun[1] });
  const key = `worldEvents.info.${INFO_KEYS[row.id] ?? row.id}`;
  const text = t(key as TextKey);
  return text === key ? null : text;
}

function order(row: WorldEventRow) {
  if (row.phase === 'Active' || row.phase === 'Open') return 0;
  return row.start === null ? 2 : 1;
}

function status(row: WorldEventRow, schedule: WorldSnapshot, now: number) {
  switch (row.phase) {
    case 'Active': return t(/^(Kundun[1-7]|Erohim|Medusa)$/.test(row.id) ? 'worldEvents.alive' : 'worldEvents.active');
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
  const [selected, setSelected] = useState<string | null>(null);
  const [details, setDetails] = useState(false);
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
  /** MekkaMU: the gens war shows over the list; a click on it opens its ranking in the details pane. */
  const war = useGensWar(open);
  const preview = host && schedule && createPortal(featuredWorldEvents(schedule, now).map(row =>
    <div key={row.id}><strong>{names[row.id] ?? row.name}</strong><small>{status(row, schedule, now)}</small></div>
  ), host);
  if (!open) return preview;
  const warChosen = selected === GENS_WAR && war !== null;
  const chosen = schedule?.rows.find(row => row.id === selected) ?? null;
  const showDetails = details && (chosen !== null || warChosen);
  return <>{preview}<RailWindow id="community-events" title={t('gm.section.events')} onClose={onClose} extraWidth={showDetails ? DETAILS_WIDTH : 0}
    caption={schedule && <span className="event-server-clock">{t('worldEvents.serverTime')} <time>{serverClock(schedule, now)}</time></span>}>
    <div className="world-event-columns">
    <div className="world-event-main">
    <p className="event-reminder-hint"><span aria-hidden="true">☆</span> {t('worldEvents.remind')}
      {(chosen || warChosen) && !details && <button type="button" className="world-event-details-open" aria-expanded={false} aria-controls="world-event-details"
        onClick={() => setDetails(true)}>{t('worldEvents.details')} ▸</button>}</p>
    {war && <GensWarBar board={war} pressed={warChosen} onClick={() => { setSelected(GENS_WAR); setDetails(true); }} />}
    {!schedule?.rows.length ? <p className="world-event-message" role="status">
      {schedule ? t('worldEvents.none') : t('quest.waitingServer')}
    </p> : <div className="world-event-scroll" onWheel={e => e.stopPropagation()} tabIndex={0} aria-label={t('gm.section.events')}>
    {SECTIONS.map(section => {
      const rows = schedule.rows.filter(row => sectionOf(row) === section);
      if (!rows.length) return null;
      return <section key={section} className="world-event-section" data-section={section}>
        <h3>{t(`worldEvents.section.${section}` as TextKey)}</h3>
        <ul>{rows.map(row => {
          const start = row.start === null ? undefined : new Date(row.start);
          const isOpen = selected === row.id;
          const content = <>
            <span className="world-event-name">{names[row.id] ?? row.name}
              {row.channel !== null && <small>{t('friends.server', { server: row.channel })}</small>}
            </span>
            <span className="world-event-status">{status(row, schedule, now)}
              {row.id === 'Raklion' && start && <small>{start.toLocaleTimeString(i18n.language, { hour: '2-digit', minute: '2-digit' })}</small>}</span>
          </>;
          return <li key={row.id} data-phase={row.phase} data-event={row.id} className={isOpen ? 'is-expanded' : undefined}>
            <div className="world-event-line">
              {(['Ticket', 'Available', 'Registration'].includes(row.phase) && !COOLDOWN.has(row.id) && !Object.hasOwn(favorites, row.id)) ? <span className="favorite-space" /> :
                <button className="event-favorite" type="button" aria-pressed={Object.hasOwn(favorites, row.id)}
                  aria-label={`${names[row.id] ?? row.name} · ${t('worldEvents.remind')}`} onClick={() => toggle(row.id)}>
                  {Object.hasOwn(favorites, row.id) ? '★' : '☆'}
                </button>}
              <button type="button" aria-pressed={isOpen} aria-controls="world-event-details" onClick={() => { setSelected(row.id); setDetails(true); }}>{content}</button>
            </div>
          </li>;
        })}</ul>
      </section>;
    })}
  </div>}
    </div>
    {showDetails && warChosen && <aside className="world-event-details" id="world-event-details" aria-label={t('worldEvents.details')}>
      <header>
        <h3>{t('gensWar.title')}</h3>
        <button type="button" aria-label={t('worldEvents.details')} aria-expanded={true} aria-controls="world-event-details" onClick={() => setDetails(false)}>◂</button>
      </header>
      <GensWarDetails board={war} />
    </aside>}
    {showDetails && schedule && chosen && <aside className="world-event-details" id="world-event-details" aria-label={t('worldEvents.details')}>
      <header>
        <h3>{names[chosen.id] ?? chosen.name}</h3>
        <button type="button" aria-label={t('worldEvents.details')} aria-expanded={true} aria-controls="world-event-details" onClick={() => setDetails(false)}>◂</button>
      </header>
      <p className="world-event-when" data-phase={chosen.phase}>{status(chosen, schedule, now)}</p>
      {chosen.start !== null && <p className="world-event-when">{t('worldEvents.nextStart')} <time>{new Date(chosen.start).toLocaleString(i18n.language, { weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</time></p>}
      {chosen.channel !== null && <p className="world-event-when">{t('friends.server', { server: chosen.channel })}</p>}
      {infoText(chosen) && <p>{infoText(chosen)}</p>}
      {chosen.phase === 'Open' && entrances[chosen.id] && <button type="button" className="world-event-enter" onClick={entrances[chosen.id]}>{t('worldEvents.enter')}</button>}
    </aside>}
    </div>
  </RailWindow></>;
});
