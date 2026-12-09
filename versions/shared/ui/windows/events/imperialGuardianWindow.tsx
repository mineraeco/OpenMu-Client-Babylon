import { observer } from 'mobx-react-lite';
import { t, type TextKey } from '@/i18n';
import { events } from '@/modules/events';
import { imperialGuardianHud, imperialGuardianWindow } from '@/modules/events/imperialGuardian';
import { EVENT_TEXT } from '@/modules/events/recipes';
import { ItemIcon } from '@/controllers/interface/components/item_icon';
import { NpcPanel } from '../_shared/npcPanel';
import { EntryStatus } from './entryStatus';

/**
 * MekkaMU: Jerint the Assistant's card in the community panel, which lets the party into the Imperial
 * Guardian, and the clock shown inside the fortress: the zone, the time and the monsters left.
 * The state lives in `src/modules/events/imperialGuardian.ts`.
 */

/** Gaion's Order (14/102), the ticket from Monday to Saturday. */
const GAIONS_ORDER = { group: 14, num: 102 };
/** Complete Secromicon (14/109), the ticket on Sunday. */
const COMPLETE_SECROMICON = { group: 14, num: 109 };

export const ImperialGuardianCard = observer(() => {
  const w = imperialGuardianWindow();
  if (!w.open) return null;

  return <NpcPanel id="imperial-guardian-enter" width={320} height={420} title={t('event.igJerint')} onClose={() => events.closeAll()}>
    <p>{t('event.igIntro')}</p>
    <div className="imperial-guardian-tickets">
      <div>
        <span className="imperial-guardian-ticket-icon"><ItemIcon item={GAIONS_ORDER} /></span>
        <span><strong>Gaion's Order</strong><span className="imperial-guardian-ticket-day">{t('event.igWeekdays')}</span></span>
      </div>
      <div>
        <span className="imperial-guardian-ticket-icon"><ItemIcon item={COMPLETE_SECROMICON} /></span>
        <span><strong>Complete Secromicon</strong><span className="imperial-guardian-ticket-day">{t('event.igSunday')}</span></span>
      </div>
    </div>
    <p>{t('event.igRules')}</p>
    <h3>{EVENT_TEXT.dgEntryTime}</h3>
    <EntryStatus id="ImperialGuardian" />
    <button type="button" onClick={() => events.enterImperialGuardian()}>{EVENT_TEXT.enter}</button>
  </NpcPanel>;
});

function clock(seconds: number): string {
  return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
}

export const ImperialGuardianClock = observer(() => {
  const hud = imperialGuardianHud();
  if (hud.timer === null && hud.result === null) return null;

  if (hud.timer === null && hud.result !== null) {
    return <aside className="kanturu-phase-clock imperial-guardian-clock">
      <header><strong>Imperial Guardian</strong></header>
      <div>{t(`event.igResult.${hud.result}` as TextKey, { experience: hud.experience })}</div>
    </aside>;
  }

  return <aside className="kanturu-phase-clock imperial-guardian-clock">
    <header>
      <strong>{t(`event.igTimer.${hud.timer}` as TextKey)}</strong>
      {hud.seconds > 0 && <time>{clock(hud.seconds)}</time>}
    </header>
    {hud.zone > 0 && <div>{t('event.igZone', { zone: hud.zone })}</div>}
    {hud.timer === 'attack' && <div className="imperial-guardian-monsters">{t('event.igMonsters', { count: hud.monsters })}</div>}
  </aside>;
});
