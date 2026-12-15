import { action, makeObservable, observable, reaction, runInAction, when } from 'mobx';
import { t } from '@/i18n';
import { Ecs } from '@/ecs/current';
import { addNotification } from '../chat';
import { loadServerManifest, serverSetting } from '../servers/serverManifest';
import { Social } from '../social/social';
import type { InProcessApi } from '../_api/host';
import { Session } from '../session';
import { moduleOn } from '../module';
import { Hero } from '../hero';
import { HeroSkills } from '../skills/state';
import { GameOptions } from '@/controllers/settings';
import { LocalStorage } from '@/core/localStorage';
import { restoreExtraItems } from './itemFilters';
import {
  MuHelperSaveDataRequestPacket,
  MuHelperStatusChangeRequestPacket,
} from '@versions/shared/packets/ClientToServerPackets';
import {
  decodeMuHelperConfig as decodeBlob,
  defaultMuHelperConfig,
  encodeMuHelperConfig,
  type MuHelperConfig,
} from './config';

/** How long after the last hit by hand the DPS stays on screen. */
const MANUAL_DPS_WINDOW_MS = 10_000;

/**
 * `MUHelper::g_MuHelper`: running or paused, the zen it has cost, and the config blob the server
 * keeps for it (`MuHelperConfigurationData`, decoded into `MuHelperState` below).
 */
export const MuHelper = new (class {
  /** Running (`Start`) vs paused (`Stop`). */
  active = false;
  startedAt = 0;
  xp = 0;
  private readonly xpBySecond = new Map<number, { second: number; amount: number }>();
  damage = 0;
  kills = 0;
  /** Hits by hand, helper off: when the current fight began and its last hit (MekkaMU shows their DPS too). */
  fightStartedAt = 0;
  lastHitAt = 0;
  private readonly damageBySecond = new Map<number, { second: number; amount: number }>();
  /** The last zen the server charged for it (`ConsumeMoney`). */
  lastMoneyConsumed = 0;
  /** Zen charged since the helper last started (`m_iTotalCost`). */
  totalMoneyConsumed = 0;
  /** The saved config blob (`MuHelperConfigurationData`, 257 bytes). */
  config: Uint8Array | null = null;

  constructor() {
    makeObservable(this, {
      active: observable,
      startedAt: observable, xp: observable, damage: observable, kills: observable, lastHitAt: observable,
      addExperience: action, addDamage: action, addKill: action,
      lastMoneyConsumed: observable,
      totalMoneyConsumed: observable,
      config: observable,
      setMuHelperStatus: action,
      setMuHelperConfig: action,
      stop: action,
      resetCharacter: action,
    });
  }

  addExperience(value: number) {
    if (!this.active || value <= 0) return;
    this.xp += value;
    const second = Math.floor(Date.now() / 1000);
    const slot = second % 60;
    const bucket = this.xpBySecond.get(slot);
    if (bucket?.second === second) bucket.amount += value;
    else this.xpBySecond.set(slot, { second, amount: value });
  }

  experienceLastMinute(now: number) {
    const second = Math.floor(now / 1000);
    let total = 0;
    for (const bucket of this.xpBySecond.values()) {
      if (bucket.second > second - 60 && bucket.second <= second) total += bucket.amount;
    }
    return total;
  }

  /** When the helper's run last dealt damage (its watchdog reads this, `loop.ts`). */
  lastHuntDamageAt = 0;

  addDamage(value: number, now = Date.now()) {
    if (this.active) {
      this.damage += value;
      this.lastHuntDamageAt = now;
      return;
    }
    if (now - this.lastHitAt > MANUAL_DPS_WINDOW_MS) this.fightStartedAt = now;
    this.lastHitAt = now;
    const second = Math.floor(now / 1000);
    const bucket = this.damageBySecond.get(second % 10);
    if (bucket?.second === second) bucket.amount += value;
    else this.damageBySecond.set(second % 10, { second, amount: value });
  }

  /** Damage per second of the hits by hand over the last 10 seconds; null once the fight is over. */
  manualDps(now: number): number | null {
    if (this.active || !this.lastHitAt || now - this.lastHitAt > MANUAL_DPS_WINDOW_MS) return null;
    const second = Math.floor(now / 1000);
    let total = 0;
    for (const bucket of this.damageBySecond.values()) {
      if (bucket.second > second - 10 && bucket.second <= second) total += bucket.amount;
    }
    const seconds = Math.min(10, Math.max(1, (now - this.fightStartedAt) / 1000));
    return total / seconds;
  }
  addKill() { if (this.active) this.kills++; }

  setMuHelperStatus(active: boolean, moneyConsumed: number) {
    const changed = this.active !== active;
    this.active = active;
    if (changed && active) {
      this.startedAt = Date.now();
      this.xpBySecond.clear();
      this.xp = this.damage = this.kills = this.totalMoneyConsumed = 0;
    }
    if (moneyConsumed > 0) {
      this.lastMoneyConsumed = moneyConsumed;
      // The running-total line of `ReceiveMuHelperStatusUpdate`
      // (WSclient.cpp:1199-1207, GlobalText 3586).
      this.totalMoneyConsumed += moneyConsumed;
      addNotification(
        t('notify.helperCost', {
          total: this.totalMoneyConsumed.toLocaleString('en-US'),
        }),
        'info'
      );
    }
    // `[MU Helper] Started` / `Stopped` (MuHelper.cpp:116/122) go to the console log.
    if (changed) {
      addNotification(
        t(active ? 'notify.helperStarted' : 'notify.helperStopped'),
        'info'
      );
    }
  }

  /**
   * `CMuHelper::Toggle` (the Start / Stop button of `CNewUIHeroPositionInfo`,
   * the Home key of the retail client): `MuHelperStatusChangeRequest` with
   * `PauseStatus` = running. `TriggerStart` refuses in a safe zone; the
   * server answers with `MuHelperStatusUpdate`, which flips `active`.
   */
  toggleMuHelper() {
    // Off (a version or a world without it): the key does nothing.
    if (!moduleOn('mu_helper')) return;
    const active = this.active;
    if (Session.isOffline) {
      // No server to answer: flip locally so the loop can be exercised
      // against the test scene.
      if (!active && Ecs.world?.playerEntity?.attributeSystem?.isAboveZero('inSafeZone')) {
        addNotification(t('notify.helperSafeZone'), 'error');
        return;
      }
      this.setMuHelperStatus(!active, 0);
      return;
    }
    if (!active && Ecs.world?.playerEntity?.attributeSystem?.isAboveZero('inSafeZone')) {
      addNotification(t('notify.helperSafeZone'), 'error');
      return;
    }
    this.sendStatusChange(active);
  }

  /** `CMuHelper::TriggerStop`: ask the server to pause it; its `MuHelperStatusUpdate` answers. */
  triggerStop() {
    this.sendStatusChange(true);
  }

  private sendStatusChange(pause: boolean) {
    const packet = MuHelperStatusChangeRequestPacket.createPacket();
    packet.PauseStatus = pause;
    Session.sendToGS(packet.buffer);
  }

  /** Stop locally without sending a request on a closed connection. */
  stop() {
    this.active = false;
  }

  /** Forget the previous character before the next one receives its configuration. */
  resetCharacter() {
    this.stop();
    this.config = null;
    this.xpBySecond.clear();
    this.startedAt = this.xp = this.kills = this.damage = this.lastHitAt = this.fightStartedAt = 0;
    this.damageBySecond.clear();
    this.lastMoneyConsumed = this.totalMoneyConsumed = 0;
    MuHelperState.windowOpen = false;
    MuHelperState.config = defaultMuHelperConfig();
    MuHelperState.draft = defaultMuHelperConfig();
  }

  setMuHelperConfig(config: Uint8Array) {
    this.config = config;
  }
})();

/**
 * MU Helper state: the live config the loop follows and the window's draft.
 * Single writer of both; `net.ts` lands the raw blob in `MuHelper.config` and a
 * reaction decodes it here, started on first use (`ensureMuHelperWatching`).
 */
export const MuHelperState = observable({
  windowOpen: false,
  config: defaultMuHelperConfig() as MuHelperConfig,
  draft: defaultMuHelperConfig() as MuHelperConfig,
});

/** The extra items as typed, per character, for the item filters: the blob keeps 14 characters. */
const typedItemsKey = () => `mu_helper_items:${Hero.name}`;

function typedItems(): string[] {
  try {
    const list: unknown = JSON.parse(LocalStorage.load(typedItemsKey()) ?? '[]');
    return Array.isArray(list) ? list.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

/** The blob's config; with the player's item filters on, each extra item's whole text put back. */
function decodeMuHelperConfig(blob: Uint8Array): MuHelperConfig {
  const config = decodeBlob(blob);
  if (HeroSkills.listReady) clearUnavailableSkills(config, new Set(HeroSkills.skills.map(skill => skill.number)));
  if (config.advancedItemFilters) return config;
  if (serverSetting('offlineHunt')) config.advancedItemFilters = false;
  else if (GameOptions.helperItemFilters) config.extraItems = restoreExtraItems(config.extraItems, typedItems());
  return config;
}

/** Equipment grants skills only while worn. Keep unrelated settings and unsaved edits intact. */
function clearUnavailableSkills(config: MuHelperConfig, known: Set<number>): void {
  for (const slots of [config.skills, config.buffs]) {
    slots.forEach((skill, index) => {
      if (skill && !known.has(skill)) slots[index] = 0;
    });
  }
}

/** Canonical clone: what survives the wire is what the copy holds. */
function cloneConfig(config: MuHelperConfig): MuHelperConfig {
  return decodeMuHelperConfig(encodeMuHelperConfig(config));
}

let stopWatching: (() => void) | null = null;

/** Start following the stored blob. Safe to call every frame/render. */
export function ensureMuHelperWatching(): void {
  if (stopWatching) return;
  reaction(
    () => Hero.name,
    () => MuHelper.resetCharacter()
  );
  reaction(
    () => HeroSkills.listReady ? new Set(HeroSkills.skills.map(skill => skill.number)) : null,
    known => {
      if (!known) return;
      clearUnavailableSkills(MuHelperState.config, known);
      clearUnavailableSkills(MuHelperState.draft, known);
    }
  );
  stopWatching = reaction(
    () => MuHelper.config,
    (blob, previous) => {
      if (!blob) return;
      runInAction(() => {
        MuHelperState.config = decodeMuHelperConfig(blob);
        // A save echo while the window is up must not stomp live edits.
        if (!previous || !MuHelperState.windowOpen) {
          MuHelperState.draft = cloneConfig(MuHelperState.config);
        }
      });
    },
    { fireImmediately: true }
  );
}

export function toggleMuHelperWindow(open?: boolean): void {
  ensureMuHelperWatching();
  runInAction(() => {
    const next = open ?? !MuHelperState.windowOpen;
    if (next) MuHelperState.draft = cloneConfig(MuHelperState.config);
    MuHelperState.windowOpen = next;
  });
}

/** The Init button (`CNewUIMuHelper::Reset` defaults). */
export function resetMuHelperDraft(): void {
  runInAction(() => {
    MuHelperState.draft = defaultMuHelperConfig();
    if (serverSetting('offlineHunt')) MuHelperState.draft.advancedItemFilters = false;
  });
}

/**
 * `SaveConfig` (NewUIMuHelper.cpp:1095-1116): apply the draft and send
 * `MuHelperSaveDataRequest`; the server echoes `MuHelperConfigurationData`.
 * Offline the config only applies locally.
 */
let moduleApi: InProcessApi | undefined;

export function installHelperPackets(api?: InProcessApi): void {
  moduleApi = api;
  api?.onPacket(blob => {
    if (serverSetting('offlineHunt') && blob.length >= 257) MuHelper.setMuHelperConfig(blob);
  });
}

export async function receiveLegacyConfig(blob: Uint8Array): Promise<void> {
  if ((blob[29] & 32) && moduleApi) {
    const socket = Session.gsSocket;
    const character = Hero.name;
    const supported = serverSetting('offlineHunt') || (await loadServerManifest()).offlineHunt;
    if (Session.gsSocket !== socket || Hero.name !== character) return;
    if (supported) {
      moduleApi?.sendPacket(new Uint8Array());
      return;
    }
    // A classic world can still read the names in the fixed-size slots.
    blob[29] &= ~32;
  }
  MuHelper.setMuHelperConfig(blob);
}

export function saveMuHelperConfig(): Uint8Array {
  const draft = MuHelperState.draft;
  const extended = Boolean(moduleApi && serverSetting('offlineHunt') && draft.advancedItemFilters);
  if (!serverSetting('offlineHunt') && GameOptions.helperItemFilters) LocalStorage.save(typedItemsKey(), JSON.stringify(draft.extraItems));
  const blob = encodeMuHelperConfig(extended ? draft : { ...draft, advancedItemFilters: false });
  if (MuHelper.config) blob[29] |= MuHelper.config[29] & 7;
  runInAction(() => {
    MuHelperState.config = decodeMuHelperConfig(blob);
    MuHelperState.windowOpen = false;
  });
  if (Session.isOffline) return blob;
  if (extended && moduleApi) {
    moduleApi.sendPacket(blob);
    return blob;
  }
  const packet = MuHelperSaveDataRequestPacket.createPacket();
  packet.setHelperData(blob);
  Session.sendToGS(packet.buffer);
  return blob;
}

/** Hand off only after this character's save is acknowledged on the same game connection. */
export async function startOfflineHunt(): Promise<void> {
  if (!serverSetting('offlineHunt') || Session.isOffline || !MuHelper.active) return;
  const socket = Session.gsSocket;
  const character = Hero.name;
  const previous = MuHelper.config;
  const saved = saveMuHelperConfig();
  try {
    await when(() => {
      const echo = MuHelper.config;
      return echo !== previous && echo?.length === saved.length && echo.every((b, i) => b === saved[i]);
    }, { timeout: 5000 });
    if (Session.gsSocket !== socket || Hero.name !== character || !MuHelper.active) return;
    if (Social.sendChat('/offlevel')) return;
  } catch {
    // A missing acknowledgement leaves this session in the world.
  }
  addNotification(t('serverMessage.offlineLevelingFailed'), 'error');
}
