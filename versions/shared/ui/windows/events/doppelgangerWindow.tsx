import { observer } from 'mobx-react-lite';
import { t, type TextKey } from '@/i18n';
import { events } from '@/modules/events';
import {
  DOPPELGANGER_PATH_END,
  DOPPELGANGER_PHASES,
  doppelgangerHud,
  doppelgangerWindow,
} from '@/modules/events/doppelganger';
import { EVENT_TEXT, formatText } from '@/modules/events/recipes';
import { ItemIcon } from '@/controllers/interface/components/item_icon';
import { NpcPanel } from '../_shared/npcPanel';
import { EntryStatus } from './entryStatus';

/**
 * MekkaMU: Lugard's gate window in the community panel, and the clock shown inside the Doppelganger:
 * the state, the time left, the phase, the monsters that reached the magic circle and the ice walker.
 * The state lives in `src/modules/events/doppelganger.ts`.
 */

/** The Mirror of Dimensions (14/111). */
const MIRROR = { group: 14, num: 111 };

/** The event's length and its loss count, as the server runs it (MekkaMU configuration). */
const EVENT_MINUTES = 10;
const MAXIMUM_GOAL = 3;

export const DoppelgangerCard = observer(() => {
  const w = doppelgangerWindow();
  if (!w.open) return null;
  const locked = w.remainMinutes !== 0;

  return <NpcPanel id="doppelganger-enter" width={320} height={380} title={EVENT_TEXT.lugard} onClose={() => events.closeAll()}>
    <p>{EVENT_TEXT.dgIntro1} {EVENT_TEXT.dgIntro2} {EVENT_TEXT.dgIntro3}</p>
    <div className="doppelganger-mirror">
      <span className="doppelganger-mirror-icon"><ItemIcon item={MIRROR} /></span>
      <strong>{EVENT_TEXT.dgMirror}</strong>
    </div>
    <p>{t('event.dgRules', { minutes: EVENT_MINUTES, max: MAXIMUM_GOAL })}</p>
    <h3>{EVENT_TEXT.dgEntryTime}</h3>
    {locked ? <p>{formatText(EVENT_TEXT.dgEnterAfter, w.remainMinutes)}</p> : <EntryStatus id="Doppelganger" />}
    <button type="button" disabled={locked} onClick={() => events.enterDoppelganger()}>{EVENT_TEXT.enter}</button>
  </NpcPanel>;
});

function clock(seconds: number): string {
  return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
}

export const DoppelgangerClock = observer(() => {
  const hud = doppelgangerHud();
  if (hud.state === null && hud.result === null) return null;

  if (hud.result !== null) {
    return <aside className="kanturu-phase-clock doppelganger-clock">
      <header><strong>Doppelganger</strong></header>
      <div>{t(`event.dgResult.${hud.result}` as TextKey)}</div>
    </aside>;
  }

  const playing = hud.state === 'playing';
  return <aside className="kanturu-phase-clock doppelganger-clock">
    <header>
      <strong>{t(`event.dgState.${hud.state}` as TextKey)}</strong>
      {hud.seconds > 0 && <time>{clock(hud.seconds)}</time>}
    </header>
    {playing && <div>{t('event.dgPhase', { phase: hud.phase, total: DOPPELGANGER_PHASES })}</div>}
    <div className={hud.goal > 0 ? 'doppelganger-goal is-hit' : 'doppelganger-goal'}>
      {t('event.dgAtCircle', { count: hud.goal, max: hud.maxGoal })}
    </div>
    {playing && <small>{t('event.dgLead', { pos: hud.lead, end: DOPPELGANGER_PATH_END })}</small>}
    {hud.iceWalker && <small className="doppelganger-ice">{t('event.dgIceWalker')}</small>}
  </aside>;
});
