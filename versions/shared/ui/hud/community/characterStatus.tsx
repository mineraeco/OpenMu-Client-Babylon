import { useEffect, useState } from 'react';
import { observer } from 'mobx-react-lite';
import { runInAction } from 'mobx';
import { formatRoundTrip } from '@/controllers/interface/hudFormat';
import { NetStats } from '@/controllers/net/roundTrip';
import { framePacer } from '@/controllers/render/fpsLimit';
import { i18n, t } from '@/i18n';
import { Hero } from '@/modules/hero';
import { characterCombatPower, formatCombatPower } from '@/modules/hero/hunting';
import { serverSetting } from '@/modules/servers/serverManifest';
import { marketApiUrl } from '@/modules/servers/serverServices';
import { masterLevel } from '@/modules/skills/masterLevel';

import { InventoryConstants } from '@/core/inventoryConstants';
import { itemStats } from '@/controllers/item_rules';
import { itemBaseName } from '@versions/shared/items/itemsDatabase';
import { DARK_RAVEN, PET_GROUP } from '@versions/shared/items/petItems';
import { useOwnSummon } from '@/modules/pets';
import { targetHealth } from '@/modules/hero/hunting';
import { HeroPortrait } from './heroPortrait';

const Vital = observer(({ label, current, max, fraction }: {
  label: string; current: number; max: number; fraction: number;
}) => {
  return <div className={`hero-vital vital-${label.toLowerCase()}`}>
    <i aria-hidden="true" style={{ width: `${fraction * 100}%` }} />
    <b>{label}</b><span>{current}/{max}</span>
  </div>;
});

export const EquippedPetLife = observer(function EquippedPetLife() {
  return <>{[InventoryConstants.PetSlot, InventoryConstants.RightHandSlot].map(slot => {
    const item = Hero.items[slot];
    if (!item || item.expiresAt || item.group !== PET_GROUP || (slot === InventoryConstants.RightHandSlot && item.num !== DARK_RAVEN)) return null;
    const maximum = itemStats(item)?.maxDurability;
    if (!maximum || item.durability === undefined) return null;
    const name = itemBaseName(item.group, item.num);
    return <div key={slot} className="hero-pet-life">
      <div><span>{name}</span><b>{item.durability}/{maximum}</b></div>
      <progress aria-label={name} value={item.durability} max={maximum} />
    </div>;
  })}</>;
});

/** Ours (MekkaMU): the elf's live summon under the pets, its health read from the server each second. */
export const SummonLife = observer(function SummonLife() {
  const summon = useOwnSummon();
  const [life, setLife] = useState<{ netId: number; hp: number; max: number } | null>(null);
  const netId = summon?.netId;
  useEffect(() => {
    if (netId === undefined) return;
    let active = true;
    let timer: number;
    const refresh = async () => {
      try {
        const mob = await targetHealth(netId);
        if (active) setLife(mob ? { netId, hp: Math.max(0, mob.hp), max: mob.max } : null);
      } catch { if (active) setLife(null); }
      if (active) timer = window.setTimeout(refresh, 1000);
    };
    void refresh();
    return () => { active = false; window.clearTimeout(timer); };
  }, [netId]);
  if (!summon) return null;
  const known = life?.netId === summon.netId && life.max > 0 ? life : null;
  return <div className="hero-pet-life">
    <div><span>{summon.name}</span>{known && <b>{known.hp.toLocaleString(i18n.language)}/{known.max.toLocaleString(i18n.language)}</b>}</div>
    <progress aria-label={summon.name} value={known?.hp ?? 1} max={known?.max ?? 1} />
  </div>;
});

function readPerformance() {
  return { fps: Math.round(framePacer.fps), ping: formatRoundTrip(NetStats.roundTripMs) };
}

const ConnectionMetrics = observer(({ service }: { service: string }) => {
  const [players, setPlayers] = useState<number | null>(null);
  const [performance, setPerformance] = useState(readPerformance);
  useEffect(() => {
    const timer = window.setInterval(() => setPerformance(readPerformance()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    async function refresh() {
      try {
        const response = await fetch(`${service}/players-online`, {
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(5000)]), cache: 'no-store',
        });
        const count = response.ok ? (await response.json()).players : null;
        if (!controller.signal.aborted) setPlayers(Number.isSafeInteger(count) && count >= 0 ? count : null);
      } catch {
        if (!controller.signal.aborted) setPlayers(null);
      }
    }
    void refresh();
    const timer = window.setInterval(refresh, 15_000);
    return () => { controller.abort(); window.clearInterval(timer); };
  }, [service]);
  return <div className="hero-connection">
    <span className="hero-online" data-available={players !== null}><b>{players ?? '–'}</b> {t('hud.online')}</span>
    <span>{t('perf.fps')} <b>{performance.fps || '–'}</b></span>
    <span>{t('perf.ping')} <b>{performance.ping}</b></span>
  </div>;
});

export const CharacterStatus = observer(() => {
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem('mu.character.collapsed') === '1');
  const name = Hero.name;
  const showPower = serverSetting('combatPowerRanking');
  useEffect(() => {
    if (!showPower || !name) return;
    let active = true;
    let pending = false;
    const refresh = async () => {
      if (document.hidden || pending) return;
      pending = true;
      try {
        const cp = await characterCombatPower();
        if (active && Hero.name === name) runInAction(() => { Hero.combatPower = cp; });
      } catch {
        // Keep the last published score during a temporary disconnect.
      } finally {
        pending = false;
      }
    };
    void refresh();
    const timer = window.setInterval(refresh, 30_000);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      active = false;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [name, showPower]);
  const power = showPower && <span className="hero-power">CP <b>{formatCombatPower(Hero.combatPower, i18n.language)}</b></span>;
  const toggle = () => {
    localStorage.setItem('mu.character.collapsed', collapsed ? '0' : '1');
    setCollapsed(!collapsed);
  };
  return (
  <section className="community-character" data-collapsed={collapsed} aria-label={Hero.name}>
    {!collapsed && <HeroPortrait>{power}</HeroPortrait>}
    <header><strong>{Hero.name}</strong><span>{t('common.level')} <b>{Hero.level}</b></span>
      <span className="hero-master">ML <b>{masterLevel()}</b></span>
      {collapsed && power}
      <button type="button" aria-label={t('bottomBar.characterInfo')} aria-expanded={!collapsed} onClick={toggle}>{collapsed ? '+' : '−'}</button></header>
    {!collapsed && <><div className="hero-vitals">
      <Vital label="HP" current={Hero.currentHP} max={Hero.maxHP} fraction={Hero.hpPercent} />
      <Vital label="MP" current={Hero.currentMP} max={Hero.maxMP} fraction={Hero.mpPercent} />
      <Vital label="SD" current={Hero.currentSD} max={Hero.maxSD} fraction={Hero.sdPercent} />
      <Vital label="AG" current={Hero.currentAG} max={Hero.maxAG} fraction={Hero.agPercent} />
    </div>
    <ConnectionMetrics service={marketApiUrl()} /></>}
  </section>
  );
});
