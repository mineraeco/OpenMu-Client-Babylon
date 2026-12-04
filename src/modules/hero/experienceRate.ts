import { EventBus } from '@/core/eventBus';
import { Hero } from './state';
import type { InProcessApi } from '../_api/host';

export type ExperienceRates = { server: number; effective: number };

let channel: InProcessApi | undefined;
let nextRequest = 0;

export function installExperienceRate(api?: InProcessApi): void {
  channel = api;
}

const totalKeys = ['resets', 'str', 'agi', 'vit', 'ene', 'cmd', 'hp', 'mp', 'sd', 'ag', 'min', 'max',
  'wizMin', 'wizMax', 'curseMin', 'curseMax', 'speed', 'magicSpeed', 'attack', 'attackPvp',
  'defense', 'defensePvp', 'block', 'blockPvp', 'critical', 'excellent', 'twice', 'ignore'] as const;
export type CharacterTotalKey = typeof totalKeys[number];
export type CharacterTotals = Record<CharacterTotalKey, number> & {
  gear?: Record<string, { flat: number; rate: number }>;
  bonuses?: {
    armorReduction: number;
    reflect: number;
    zenBonus: number;
    criticalBonus: number;
    excellentBonus: number;
  };
  wcoin?: number | null;
  maxAttackSpeed?: number | null;
  maxMagicSpeed?: number | null;
};

/** Read the limits on entry and map change. Refresh the totals while the sheet is open. */
export function watchCharacterTotals(update: (totals: CharacterTotals | null) => void, sheetOpen: boolean): () => void {
  const api = channel;
  update(null);
  if (!api) return () => {};
  let request = 0;
  const stop = api.onPacket(bytes => {
    if (bytes[0] !== 123 || bytes.length === 20) return;
    let reply;
    try { reply = JSON.parse(new TextDecoder().decode(bytes)); } catch { return; }
    if (reply?.id !== request || !totalKeys.every(key => Number.isFinite(reply.data?.[key]))) return;
    const totals: CharacterTotals = reply.data;
    if (typeof totals.wcoin === 'number' && Number.isSafeInteger(totals.wcoin) && totals.wcoin >= 0) {
      Hero.wcoin = totals.wcoin;
    }
    if (typeof totals.maxAttackSpeed === 'number' && Number.isFinite(totals.maxAttackSpeed) && totals.maxAttackSpeed > 0) {
      Hero.maximumAttackSpeed = totals.maxAttackSpeed;
    }
    if (typeof totals.maxMagicSpeed === 'number' && Number.isFinite(totals.maxMagicSpeed) && totals.maxMagicSpeed > 0) {
      Hero.maximumMagicSpeed = totals.maxMagicSpeed;
    }
    update(totals);
  });
  const refresh = () => {
    request = nextRequest = (nextRequest + 1) >>> 0;
    const bytes = new Uint8Array(5);
    new DataView(bytes.buffer).setUint32(0, request, true);
    bytes[4] = 1;
    api.sendPacket(bytes);
  };
  if (sheetOpen || Hero.maximumAttackSpeed == null || Hero.maximumMagicSpeed == null) refresh();
  if (sheetOpen) {
    EventBus.on('ItemMoved', refresh);
    EventBus.on('ItemRemoved', refresh);
  }
  const timer = sheetOpen ? window.setInterval(refresh, 5000) : undefined;
  const stopMap = api.onMapChange(refresh);
  return () => {
    EventBus.off('ItemMoved', refresh);
    EventBus.off('ItemRemoved', refresh);
    window.clearInterval(timer);
    stopMap();
    stop();
  };
}

/** Poll while the HUD is mounted. An echoed request id excludes late replies after a character or gear change. */
export function watchExperienceRate(update: (rates: ExperienceRates | null) => void): () => void {
  const api = channel;
  update(null);
  if (!api) return () => {};

  let request = 0;
  let timeout: number;
  const stopPackets = api.onPacket(bytes => {
    if (bytes.byteLength !== 20) return;
    const reply = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    if (reply.getUint32(0, true) !== request) return;
    const server = reply.getFloat64(4, true);
    const effective = reply.getFloat64(12, true);
    if (![server, effective].every(value => Number.isFinite(value) && value >= 0)) return;
    window.clearTimeout(timeout);
    update({ server, effective });
  });

  const refresh = () => {
    request = nextRequest = (nextRequest + 1) >>> 0;
    const query = new DataView(new ArrayBuffer(4));
    query.setUint32(0, request, true);
    window.clearTimeout(timeout);
    timeout = window.setTimeout(() => update(null), 5000);
    api.sendPacket(new Uint8Array(query.buffer));
  };
  refresh();
  // After the server has accepted the move the authoritative equipment bonuses are available.
  EventBus.on('ItemMoved', refresh);
  EventBus.on('ItemRemoved', refresh);
  const stopMap = api.onMapChange(refresh);
  const timer = window.setInterval(refresh, 15_000);
  return () => {
    EventBus.off('ItemMoved', refresh);
    EventBus.off('ItemRemoved', refresh);
    stopPackets();
    stopMap();
    window.clearInterval(timer);
    window.clearTimeout(timeout);
  };
}


export type BuffValue = { name: string; value: number; percent: boolean };

/** Request only the effect being inspected, from the current character's channel. */
export function watchBuffValues(kind: 'skill' | 'effect', number: number, update: (values: BuffValue[]) => void) {
  update([]);
  const api = channel;
  if (!api || !Number.isInteger(number)) return () => {};
  const id = nextRequest = (nextRequest + 1) >>> 0;
  const stop = api.onPacket(bytes => {
    if (bytes[0] !== 123) return;
    let reply;
    try { reply = JSON.parse(new TextDecoder().decode(bytes)); } catch { return; }
    if (reply?.id === id && Array.isArray(reply.values)) {
      update(reply.values.filter((v: BuffValue) => typeof v?.name === 'string' && Number.isFinite(v.value)));
    }
  });
  const data = new DataView(new ArrayBuffer(7));
  data.setUint32(0, id, true);
  data.setUint8(4, kind === 'skill' ? 2 : 3);
  data.setUint16(5, number, true);
  api.sendPacket(new Uint8Array(data.buffer));
  return stop;
}
