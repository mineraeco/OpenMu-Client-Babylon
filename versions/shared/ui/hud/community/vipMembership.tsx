import { observer } from 'mobx-react-lite';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { i18n, t } from '@/i18n';
import { vipStatus, vipCheckout, type VipPlan, type VipStatus } from '@/modules/marketplace/api';

import { Social } from '@/modules/social/social';
import { PlaytimeRewards, usePlaytimeRewards } from './playtimeRewards';
import { Achievements, useAchievements } from '../achievements';

const tierName = (tier: number) => ['FREE', 'Bronze', t('vip.silver'), 'Gold'][tier] ?? '–';

type VipTab = 'plans' | 'rewards' | 'achievements' | 'benefits';
const tabs = [['plans', 'vip.tabPlans'], ['rewards', 'vip.tabRewards'], ['achievements', 'ach.tab'], ['benefits', 'vip.tabBenefits']] as const;

/** The /offlevel time the account has left today, or why there is none. */
function offlineLeft(status: VipStatus): string {
  const hours = status.plans.find(plan => plan.tier === status.tier)?.offlineHours;
  if (typeof status.offlineSecondsLeft !== 'number' || typeof hours !== 'number') return '–';
  return hours > 0 ? formatDuration(status.offlineSecondsLeft) : t('vip.noOffline');
}

/** Seconds as "3h 05min". */
export function formatDuration(seconds: number): string {
  const minutes = Math.floor(Math.max(0, seconds) / 60);
  return `${Math.floor(minutes / 60)}h ${String(minutes % 60).padStart(2, '0')}min`;
}

/**
 * A plan's button against the running paid pass: the same plan renews (30 more days after it), a higher
 * one is an upgrade that costs only the difference for the days left, and a lower one can't be bought.
 */
function PlanAction({ plan, status, money, disabled, onBuy }: {
  plan: VipPlan; status: VipStatus; money: Intl.NumberFormat; disabled: boolean; onBuy(): void;
}) {
  const paid = status.paidTier ?? 0;
  if (paid > 0 && plan.tier < paid) {
    return <footer><button disabled title={t('vip.lowerHelp')}>{t('vip.lower')}</button></footer>;
  }
  if (paid > 0 && plan.tier > paid && typeof plan.upgradeCents === 'number') {
    const until = status.until ? new Date(status.until).toLocaleDateString(i18n.language) : '';
    return <footer className="vip-upgrade">
      <small>{t('vip.upgradePrice', { price: money.format(plan.upgradeCents / 100), date: until })}</small>
      <button disabled={disabled} onClick={onBuy}>{t('vip.upgrade')}</button>
      <small>{t('vip.upgradeHelp', { price: money.format(plan.cents / 100) })}</small>
    </footer>;
  }
  return <footer><button disabled={disabled} onClick={onBuy}>{t(paid > 0 && plan.tier === paid ? 'vip.renew' : 'marketplace.buy')}</button></footer>;
}

export const VipMembership = observer(({ portrait, experience }: { portrait: ReactNode; experience: ReactNode }) => {
  const rewards = usePlaytimeRewards();
  const dialog = useRef<HTMLDialogElement>(null);
  const attempts = useRef(new Map<number, string>());
  const [status, setStatus] = useState<VipStatus>();
  const [open, setOpen] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const [failed, setFailed] = useState(false);
  const [payError, setPayError] = useState(false);
  const [confirm, setConfirm] = useState<'stats' | 'master' | null>(null);
  const [tab, setTab] = useState<VipTab>('plans');
  const achievements = useAchievements(open && tab === 'achievements');
  const [buying, setBuying] = useState(false);
  useEffect(() => {
    let active = true;
    const load = () => vipStatus().then(value => {
      if (active) { setStatus(value); setFailed(false); }
    }).catch(() => { if (active) setFailed(true); });
    void load();
    const timer = window.setInterval(load, 60_000);
    return () => { active = false; clearInterval(timer); };
  }, [open, refresh]);
  const refreshRewards = rewards.refresh;
  useEffect(() => {
    if (open) {
      dialog.current?.showModal();
      void refreshRewards();
    }
  }, [open, refreshRewards]);
  async function buy(tier: number) {
    const tab = window.open('about:blank', '_blank');
    setPayError(false);
    if (!tab) { setPayError(true); return; }
    tab.opener = null;
    setBuying(true);
    try {
      const attempt = attempts.current.get(tier) ?? crypto.randomUUID();
      attempts.current.set(tier, attempt);
      const { url } = await vipCheckout(tier, attempt);
      if (new URL(url).origin !== 'https://checkout.stripe.com') throw new Error('Unexpected checkout URL');
      tab.location.replace(url);
      attempts.current.delete(tier);
    } catch {
      tab.close();
      setPayError(true);
    } finally { setBuying(false); }
  }
  const money = new Intl.NumberFormat(i18n.language, { style: 'currency', currency: 'BRL' });
  return <>
    <button className="vip-portrait-button" aria-label={t('vip.title')} onClick={() => setOpen(true)}>{portrait}{(rewards.ready || achievements.ready) &&
      <b className="reward-badge" title={t('hunt.claim')} aria-label={t('hunt.claim')}>!</b>}</button>
    {experience}
    <button className="vip-tier" onClick={() => setOpen(true)} aria-label={t('vip.current') + ' ' + tierName(status?.tier ?? -1)}>
      {tierName(status?.tier ?? -1)}
    </button>
    {open && createPortal(<dialog ref={dialog} className="vip-membership" aria-labelledby="vip-title" onClose={() => { setOpen(false); setConfirm(null); setTab('plans'); }}>
      <header className="vip-heading"><div><h2 id="vip-title">{t('vip.title')}</h2></div>
        {/* MekkaMU: the running plan stays in the heading on every tab (owner, 22 December 2026). */}
        {status && <div className={'vip-plan-chip metal-' + status.tier}><small>{t('vip.current')}</small><strong>{tierName(status.tier)}</strong>
          {status.until && <small>{t('vip.until', { date: new Date(status.until).toLocaleDateString(i18n.language) })}</small>}</div>}
        <button className="vip-close" autoFocus aria-label={t('common.close')} onClick={() => dialog.current?.close()}>×</button></header>
      <div className="vip-tabs" role="tablist">{tabs.map(([id, label]) =>
        <button key={id} role="tab" id={'vip-tab-' + id} aria-selected={tab === id} aria-controls="vip-panel"
          tabIndex={tab === id ? 0 : -1} onClick={() => setTab(id)}>{t(label)}{(id === 'rewards' ? rewards.ready : id === 'achievements' && achievements.ready) &&
          <b className="reward-badge" aria-label={t('hunt.claim')}>!</b>}</button>)}</div>
      <div className="vip-body" role="tabpanel" id="vip-panel" aria-labelledby={'vip-tab-' + tab}>
      {tab !== 'rewards' && tab !== 'achievements' && failed && <p role="alert">{t('vip.failed')} <button onClick={() => setRefresh(n => n + 1)}>{t('vip.retry')}</button></p>}
      {tab !== 'rewards' && tab !== 'achievements' && !status && !failed && <p aria-busy="true">{t('common.loading')}</p>}
      {tab === 'plans' && status && <>
        <ul className="vip-plans">{status.plans.filter(plan => plan.tier > 0).map(plan =>
          <li key={plan.tier} className={'metal-' + plan.tier + (status.tier === plan.tier ? ' current' : '')}>
            <h3>{tierName(plan.tier)}</h3>
            <div className="vip-price"><strong>{money.format(plan.cents / 100)}</strong><small> / {t('vip.days')}</small></div>
            <dl className="vip-coins">
              <div><dt>{t('vip.coinsPerReset')}</dt><dd>{plan.coinsPerReset}</dd></div>
              <div><dt>{t('vip.dailyCap')}</dt><dd>{plan.dailyCoinLimit} WCoin</dd></div>
            </dl>
            <ul className="vip-benefits">
              <li>+{Math.round(100 * (plan.xp - 1))}% XP</li>
              <li>{t('hunt.daily')} {plan.tier + 1}×</li>
              <li>{t('vip.reset')} {plan.level}</li>
              {plan.master && <li>{t('hunt.master')}</li>}
              {plan.stats && <li>{t('hunt.stats')}</li>}
              {typeof plan.offlineHours === 'number' && plan.offlineHours > 0 && <li>{t('vip.offline', { hours: plan.offlineHours })}</li>}
            </ul>
            <PlanAction plan={plan} status={status} money={money} disabled={!status.checkout || buying} onBuy={() => void buy(plan.tier)} />
          </li>)}</ul>
        {status.plans.filter(plan => plan.tier === 0).map(plan => <div key={plan.tier} className="vip-free">
          <b>{tierName(plan.tier)}</b><span>{t('vip.reset')} {plan.level}</span><span>{plan.coinsPerReset} {t('vip.coinsPerReset')}</span>
          <span>{t('vip.dailyCap')} · {plan.dailyCoinLimit} WCoin</span>
          {typeof plan.offlineHours === 'number' && <span>{plan.offlineHours > 0 ? t('vip.offline', { hours: plan.offlineHours }) : t('vip.noOffline')}</span>}
        </div>)}
        <p className="vip-cap-note">{t('vip.resetCap')}</p>
        <p className="vip-footnote">{t(status.checkout ? 'vip.relogin' : 'vip.soon')}</p>
        {payError && <p role="alert">{t('vip.checkoutError')}</p>}</>}
      {tab === 'benefits' && status && <>
        <div className="vip-tools">{(['stats', 'master'] as const).map(action => {
          const allowed = status.plans.find(p => p.tier === status.tier)?.[action] === true;
          return <button key={action} disabled={!allowed} onClick={() => setConfirm(action)}>
            <i aria-hidden="true">{action === 'stats' ? '↺' : '✦'}</i>
            <b>{t(action === 'stats' ? 'hunt.stats' : 'hunt.master')}</b>
            <small>{allowed ? t('vip.available') : t('vip.needs', { plan: action === 'stats' ? tierName(3) : 'VIP' })}</small></button>;
        })}</div>
        {confirm && <div className="vip-confirm" role="group" aria-label={t('hunt.confirm')}>
          <strong>{t(confirm === 'stats' ? 'hunt.stats' : 'hunt.master')}?</strong>
          <button onClick={() => setConfirm(null)}>{t('common.cancel')}</button>
          <button onClick={() => {
            if (Social.sendChat(confirm === 'stats' ? '/resetstats' : '/resetmaster')) dialog.current?.close();
          }}>{t('hunt.confirm')}</button></div>}
        <div className="vip-offline">
          <small>{t('vip.offlineLeft')}</small>
          <strong>{offlineLeft(status)}</strong>
          <small>{t('vip.offlineResets')}</small>
        </div></>}
      {tab === 'rewards' && <PlaytimeRewards rewards={rewards} />}
      {tab === 'achievements' && <Achievements achievements={achievements} />}
      </div>
    </dialog>, document.fullscreenElement ?? document.body)}
  </>;
});
