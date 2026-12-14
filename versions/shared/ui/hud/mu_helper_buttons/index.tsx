import { serverSetting } from '@/modules/servers/serverManifest';
import { useEffect, useState } from 'react';
import { observer } from 'mobx-react-lite';
import { isOn } from '@/controllers/fidelity';
import { MuButton } from '@/controllers/interface/components/mu_button';
import { GameOptions, uiScaleFactor } from '@/controllers/settings';
import { Ecs } from '@/ecs/current';
import { MuHelper } from '@/modules/mu_helper';
import { MuHelperState, toggleMuHelperWindow } from '@/modules/mu_helper/state';
import { eventSchedule } from '@/modules/events/schedule';
import { t } from '@/i18n';
import { Hero } from '@/modules/hero';
import { masterExperienceActive } from '@/modules/hero/characterStats';
import {
  EVENT_ROW_GAP,
  EVENT_ROW_HEIGHT,
  MINIMAP_SLOT_HEIGHT,
  MINIMAP_SLOT_TOP,
} from '../../windows/events/layout';

/**
 * The time to the next level at the last minute's pace. The experience bar counts the total since
 * level 1, so a level needs only the gap to the next total, which this makes visible.
 */
export function nextLevelEta(perMinute: number, hero: Pick<typeof Hero, 'exp' | 'expToNextLvl' | 'charClass' | 'level'> = Hero): string | null {
  if (perMinute <= 0 || masterExperienceActive(hero.charClass, hero.level)) return null;
  const left = hero.expToNextLvl - hero.exp;
  if (left <= 0) return null;
  const totalSeconds = Math.ceil(left / perMinute * 60);
  const minutes = Math.floor(totalSeconds / 60);
  return minutes >= 60 ? `${Math.floor(minutes / 60)}h${String(minutes % 60).padStart(2, '0')}`
    : `${minutes}:${String(totalSeconds % 60).padStart(2, '0')}`;
}

/** How long the helper has been on, as `m:ss` or `h:mm:ss`. */
export function helperUptime(startedAt: number, now: number): string {
  const total = Math.max(0, Math.floor((now - startedAt) / 1000));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor(total / 60) % 60;
  const seconds = String(total % 60).padStart(2, '0');
  return hours > 0 ? `${hours}:${String(minutes).padStart(2, '0')}:${seconds}` : `${minutes}:${seconds}`;
}

/** The helper's time on, in the card's free width; it ticks every second. */
const HelperUptime = observer(function HelperUptime() {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  if (!MuHelper.active || !MuHelper.startedAt) return null;
  return <span className="helper-uptime" title={t('muHelperButtons.uptimeHelp')}>
    <small>{t('muHelperButtons.uptime')}</small><strong>{helperUptime(MuHelper.startedAt, now)}</strong>
  </span>;
});

const HelperRates = observer(function HelperRates() {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const seconds = Math.max(1, (now - MuHelper.startedAt) / 1000);
  const format = (n: number) => Math.round(n).toLocaleString();
  const perMinute = MuHelper.experienceLastMinute(now);
  const eta = nextLevelEta(perMinute);
  return <div className="helper-rates"><span>XP/min {format(perMinute)}</span>
    <span>DPS {format(MuHelper.damage / seconds)}</span><span>{t('session.kills')} {MuHelper.kills}</span>
    {eta && <span title={t('muHelperButtons.nextLevelHelp', { amount: format(Hero.expToNextLvl - Hero.exp) })}>{t('muHelperButtons.nextLevel', { time: eta })}</span>}</div>;
});

/** Helper off: the DPS of the hits by hand, shown until 10 seconds after the last one. */
const ManualDps = observer(function ManualDps() {
  const [now, setNow] = useState(Date.now);
  const fighting = MuHelper.lastHitAt > 0;
  useEffect(() => {
    if (!fighting) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [fighting]);
  const dps = MuHelper.manualDps(Math.max(now, MuHelper.lastHitAt));
  if (dps === null) return null;
  return <div className="helper-rates"><span>DPS {Math.round(dps).toLocaleString()}</span></div>;
});

const RIGHT = 10;
const GAP = 6;

/**
 * Ours (`muHelperButtons`): the Home and End keys as buttons, top right under the minimap slot
 * and the event timers. Draws nothing on Classic.
 */
export const MuHelperButtons = observer(({ inline = false }: { inline?: boolean }) => {
  if (serverSetting('communityHud') !== inline) return null;
  if (!Ecs.world?.playerEntity) return null;

  if (inline) {
    const action = t(MuHelper.active ? 'muHelperButtons.stop' : 'muHelperButtons.start');
    return <div className="community-helper-wrap"><section className="community-helper" aria-label={t('muHelper.title')}>
      <button type="button" className="helper-toggle" aria-label={action} aria-pressed={MuHelper.active}
        onClick={() => MuHelper.toggleMuHelper()}>
        <span className="helper-play" aria-hidden="true">{MuHelper.active ? 'Ⅱ' : null}</span>
        <span><strong>{t('muHelper.title')}</strong><small>{action}</small></span>
        <HelperUptime />
      </button>
      <button type="button" className="helper-settings" aria-label={t('muHelperButtons.settings')}
        title={t('muHelperButtons.settings')} aria-expanded={MuHelperState.windowOpen}
        onClick={() => toggleMuHelperWindow()}>⚙</button>
    </section>{MuHelper.active ? <HelperRates /> : <ManualDps />}</div>;
  }

  if (!isOn('muHelperButtons')) return null;

  const ui = uiScaleFactor(GameOptions.uiScale);
  // The event timers' slot (`events/eventTimers.tsx`), then below their rows.
  const rows = GameOptions.eventTimers ? eventSchedule().length : 0;
  const top = MINIMAP_SLOT_TOP + (MINIMAP_SLOT_HEIGHT + EVENT_ROW_GAP + rows * EVENT_ROW_HEIGHT + GAP) * ui;

  return (
    <div
      style={{
        position: 'absolute',
        top,
        right: RIGHT,
        display: 'flex',
        gap: 4,
        transform: `scale(${ui})`,
        transformOrigin: '100% 0',
        pointerEvents: 'auto',
        zIndex: 10,
      }}
    >
      <MuButton
        file="newui_btn_empty.OZT"
        width={108}
        height={29}
        frames={{ up: 0, active: 1, down: 2 }}
        label={t(MuHelper.active ? 'muHelperButtons.stop' : 'muHelperButtons.start')}
        labelStyle={{ fontWeight: 'bold', fontSize: 11, color: MuHelper.active ? '#7CFC7C' : '#FFD700' }}
        onClick={() => MuHelper.toggleMuHelper()}
      />
      <MuButton
        file="newui_btn_empty.OZT"
        width={108}
        height={29}
        frames={{ up: 0, active: 1, down: 2 }}
        label={t('muHelperButtons.settings')}
        labelStyle={{ fontWeight: 'bold', fontSize: 11 }}
        onClick={() => toggleMuHelperWindow()}
      />
    </div>
  );
});
