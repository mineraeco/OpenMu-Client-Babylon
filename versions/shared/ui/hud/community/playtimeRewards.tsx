import { useCallback, useEffect, useRef, useState } from 'react';
import { observer } from 'mobx-react-lite';
import { i18n, t } from '@/i18n';
import { localisedItemName } from '@/controllers/assets/mu';
import { ItemIcon } from '@/controllers/interface/components/item_icon';
import { itemDef } from '@/controllers/item_rules/itemStats';
import { playRewards, type Rewards } from '@/modules/hero/hunting';

export const dailyMilestones = [30, 60, 120, 240] as const;
// Stable identifier shared with older clients and existing weekly claims.
const weeklyClaimKey = 600;
// WCoin of the weekly prize at VIP Free; the server multiplies it like the daily rewards.
const weeklyWcoin = 200;
const timedItems = [[12, 15, 1], [14, 14, 1], [14, 16, 1], [14, 13, 2]];
const loginItems = [[], [[12,15,2]], [[14,13,2]], [[13,14,1]], [[14,14,3]], [[14,16,3]], [[14,13,5],[14,11,2]]] as const;

function itemName(group: number, num: number) {
  return localisedItemName(group, num) ?? itemDef(group, num)?.name ?? (group + '/' + num);
}

function duration(minutes: number) {
  const format = (unit: 'hour' | 'minute', n: number) =>
    new Intl.NumberFormat(i18n.language, { style: 'unit', unit, unitDisplay: 'narrow' }).format(n);
  const hours = Math.floor(minutes / 60);
  if (!hours) return format('minute', minutes);
  return format('hour', hours) + (minutes % 60 ? ' ' + format('minute', minutes % 60) : '');
}

export function usePlaytimeRewards() {
  const [state, setState] = useState<Rewards>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const [delivered, setDelivered] = useState(false);
  const serial = useRef(0);
  const mounted = useRef(false);
  const pending = useRef(false);
  const refreshing = useRef(false);
  const refresh = useCallback(async () => {
    if (pending.current || refreshing.current) return;
    refreshing.current = true;
    const seq = ++serial.current;
    try {
      const result = await playRewards();
      if (mounted.current && seq === serial.current) {
        setState(result);
        setError(false);
      }
    } catch {
      if (mounted.current && seq === serial.current) setError(true);
    } finally {
      refreshing.current = false;
    }
  }, []);

  async function load(step = 0) {
    if (!step) return refresh();
    if (pending.current) return;
    const seq = ++serial.current;
    pending.current = true;
    setBusy(true);
    setDelivered(false);
    try {
      const result = await playRewards(step);
      if (mounted.current && seq === serial.current) {
        setState(result);
        setError(false);
        setDelivered(result.result === 'delivered');
      }
    } catch {
      if (mounted.current && seq === serial.current) setError(true);
    } finally {
      if (mounted.current && seq === serial.current) {
        pending.current = false;
        setBusy(false);
      }
    }
  }

  useEffect(() => {
    mounted.current = true;
    const first = window.setTimeout(refresh, 0);
    const timer = window.setInterval(refresh, 20000);
    return () => { mounted.current = false; window.clearTimeout(first); window.clearInterval(timer); };
  }, [refresh]);
  const today = Math.floor((state?.daily ?? 0) / 60);
  const week = Math.floor((state?.weekly ?? 0) / 60);
  const next = dailyMilestones.find(n => !state?.claimed.includes(n));
  const weeklyTarget = state?.weeklyTargetMinutes ?? 24 * 60;
  const weeklyDone = state?.claimed.includes(weeklyClaimKey);
  const ready = !!state?.loginReady || (!!next && today >= next) || (!!state && !weeklyDone && week >= weeklyTarget);
  return {state, busy, error, delivered, load, refresh, today, week, weeklyTarget, next, weeklyDone, ready};
}

export const PlaytimeRewards = observer(function PlaytimeRewards({ rewards }: { rewards: ReturnType<typeof usePlaytimeRewards> }) {
  const {state, busy, error, delivered, load, today, week, weeklyTarget, next, weeklyDone} = rewards;
  return <section className="play-rewards" aria-labelledby="play-rewards-title">
    <header className="rewards-heading"><h3 id="play-rewards-title">{t('hunt.daily')}{state && <span className="reward-multiplier">{state.dailyMultiplier ?? 1}×</span>}</h3>
      {state && <strong>{duration(today)}</strong>}</header>
    {!state && !error && <p aria-busy="true">{t('common.loading')}</p>}
    {error && <button onClick={() => void load()}>{t('vip.retry')}</button>}
    {state && <>
      <ol className="reward-path">{dailyMilestones.map((minutes, index) => {
        const [group, num, count] = timedItems[index];
        const claimed = state.claimed.includes(minutes);
        const available = today >= minutes;
        return <li key={minutes} className={claimed ? 'claimed' : available ? 'ready' : ''}>
          <time dateTime={`PT${minutes}M`}>{duration(minutes)}</time>
          <span className="reward-art"><ItemIcon item={{ group, num }} /></span>
          <small className="reward-name">{state.claimedQuantities?.[minutes] ?? count * (state.dailyMultiplier ?? 1)} × {itemName(group, num)}</small>
          {(claimed || available) && <span className="reward-state">
            {claimed && <span aria-hidden="true">✓ </span>}{t(claimed ? 'hunt.claimed' : 'worldEvents.available')}
          </span>}
        </li>;
      })}</ol>
      <div className="reward-claim"><span>{next && today < next ? t('hunt.next', { time: duration(next - today) }) : ''}</span>
        <button disabled={busy || !next || today < next} onClick={() => next && void load(next)}>
          {!next ? '✓ ' + t('hunt.claimed') : t('hunt.claim')}</button></div>
      <section className="reward-week"><div><h3>{t('hunt.week')}<span className="reward-multiplier">{state.dailyMultiplier ?? 1}×</span></h3><b>{duration(week)} / {duration(weeklyTarget)}</b></div>
        <progress value={Math.min(week, weeklyTarget)} max={weeklyTarget} aria-label={t('hunt.week')} />
        <div><span>{state?.claimedQuantities?.[weeklyClaimKey] ?? weeklyWcoin * (state?.dailyMultiplier ?? 1)} WCoin</span><button disabled={busy || weeklyDone || week < weeklyTarget} onClick={() => void load(weeklyClaimKey)}>
          {weeklyDone ? '✓ ' + t('hunt.claimed') : t('hunt.claim')}</button></div></section>
      <section className="login-rewards"><h3>{t('hunt.loginWeek')}</h3>
        <ol>{loginItems.map((items, index) => <li key={index}>
          <span>{t('hunt.loginDay', { day: index + 1 })}</span>
          <strong>{index === 0 ? (1_000_000).toLocaleString(i18n.language) + ' Zen' :
            items.map(([group, num, count]) => count + ' × ' + (group === 14 && num === 11 ? 'Box of Kundun +5' : itemName(group,num))).join(' + ')}</strong>
          {index < state.loginDays ? '✓' : index === state.loginDays && state.loginReady &&
            <button disabled={busy} onClick={() => void load(-index - 1)}>{t('hunt.claim')}</button>}
        </li>)}</ol></section>
    </>}
    {(delivered || !!state?.pending) && <p role="status">{t(state?.pending ? 'hunt.waiting' : 'hunt.delivery')}</p>}
  </section>;
});
