import { EventBus } from '@/core/eventBus';
import { Hero } from './state';
import type { InProcessApi } from '../_api/host';

/** `party` is what the party's class line bonus adds to the rate (0 without one), already part of `effective`. */
export type ExperienceRates = { server: number; effective: number; party?: number };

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
    /** The share Soul Barrier takes off, while it is active. */
    soulBarrier?: number;
    /** The share the damage factor of wings and options takes off. */
    receiveDecrease?: number;
    reflect: number;
    zenBonus: number;
    criticalBonus: number;
    excellentBonus: number;
  };
  wcoin?: number | null;
  points?: number | null;
  maxAttackSpeed?: number | null;
  /** MekkaMU: the speed of the agility points alone (up to `maxSpeedPoints`); items and buffs add the rest. */
  speedPoints?: number | null;
  magicSpeedPoints?: number | null;
  maxSpeedPoints?: number | null;
  maxMagicSpeed?: number | null;
};

/** Read the limits on entry and map change. Refresh the totals while the sheet is open. */
export function watchCharacterTotals(update: (totals: CharacterTotals | null) => void, sheetOpen: boolean): () => void {
  const api = channel;
  update(null);
  if (!api) return () => {};
  let request = 0;
  const stop = api.onPacket(bytes => {
    if (bytes[0] !== 123 || bytes.length === 20 || bytes.length === 28) return;
    let reply;
    try { reply = JSON.parse(new TextDecoder().decode(bytes)); } catch { return; }
    if (reply?.id !== request || !totalKeys.every(key => Number.isFinite(reply.data?.[key]))) return;
    const totals: CharacterTotals = reply.data;
    if (typeof totals.wcoin === 'number' && Number.isSafeInteger(totals.wcoin) && totals.wcoin >= 0) {
      Hero.wcoin = totals.wcoin;
    }
    if (typeof totals.points === 'number' && Number.isSafeInteger(totals.points) && totals.points >= 0) {
      Hero.points = totals.points;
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
  EventBus.on('CharacterInformation', refresh);
  EventBus.on('CharacterInformationExtended', refresh);
  EventBus.on('CharacterLevelUpdate', refresh);
  EventBus.on('CharacterLevelUpdateExtended', refresh);
  if (sheetOpen || Hero.maximumAttackSpeed == null || Hero.maximumMagicSpeed == null) refresh();
  if (sheetOpen) {
    EventBus.on('ItemMoved', refresh);
    EventBus.on('ItemRemoved', refresh);
  }
  const timer = sheetOpen ? window.setInterval(refresh, 5000) : undefined;
  const stopMap = api.onMapChange(refresh);
  return () => {
    EventBus.off('CharacterInformation', refresh);
    EventBus.off('CharacterInformationExtended', refresh);
    EventBus.off('CharacterLevelUpdate', refresh);
    EventBus.off('CharacterLevelUpdateExtended', refresh);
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
    // 20 bytes from a server without the party bonus, 28 with it.
    if (bytes.byteLength !== 20 && bytes.byteLength !== 28) return;
    const reply = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    if (reply.getUint32(0, true) !== request) return;
    const server = reply.getFloat64(4, true);
    const effective = reply.getFloat64(12, true);
    if (![server, effective].every(value => Number.isFinite(value) && value >= 0)) return;
    const party = bytes.byteLength === 28 ? reply.getFloat64(20, true) : undefined;
    window.clearTimeout(timeout);
    update(party !== undefined && Number.isFinite(party) && party >= 0 ? { server, effective, party } : { server, effective });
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

/** What the server adds for a skill: its damage range for the caster as he is now, or what a heal restores (HP, or SD for Recovery). */
export type SkillPower = { damage?: { min: number; max: number }; heal?: number; shield?: number };

function skillPower(reply: { damage?: unknown; heal?: unknown; shield?: unknown }): SkillPower {
  const power: SkillPower = {};
  const damage = reply.damage as { min?: unknown; max?: unknown } | null | undefined;
  if (damage && Number.isFinite(damage.min) && Number.isFinite(damage.max) && (damage.max as number) > 0) {
    power.damage = { min: damage.min as number, max: damage.max as number };
  }
  if (typeof reply.heal === 'number' && Number.isFinite(reply.heal) && reply.heal > 0) power.heal = reply.heal;
  if (typeof reply.shield === 'number' && Number.isFinite(reply.shield) && reply.shield > 0) power.shield = reply.shield;
  return power;
}

/** Request only the effect being inspected, from the current character's channel. */
export function watchBuffValues(kind: 'skill' | 'effect', number: number, update: (values: BuffValue[], power?: SkillPower) => void) {
  update([]);
  const api = channel;
  if (!api || !Number.isInteger(number)) return () => {};
  const id = nextRequest = (nextRequest + 1) >>> 0;
  const stop = api.onPacket(bytes => {
    if (bytes[0] !== 123) return;
    let reply;
    try { reply = JSON.parse(new TextDecoder().decode(bytes)); } catch { return; }
    if (reply?.id === id && Array.isArray(reply.values)) {
      update(reply.values.filter((v: BuffValue) => typeof v?.name === 'string' && Number.isFinite(v.value)), skillPower(reply));
    }
  });
  const data = new DataView(new ArrayBuffer(7));
  data.setUint32(0, id, true);
  data.setUint8(4, kind === 'skill' ? 2 : 3);
  data.setUint16(5, number, true);
  api.sendPacket(new Uint8Array(data.buffer));
  return stop;
}

let nextStatRequest = 0x60000000;

/**
 * Ours: adds `amount` points to a stat in one request (request 5 of the hero module), the way the
 * server's `/add str 100` does, instead of the protocol's one point per request. The server answers
 * with the points it added and refreshes the character's stats itself. Null without the module.
 */
export function requestStatPoints(stat: number, amount: number): Promise<number> | null {
  const api = channel;
  if (!api) return null;
  // The server reads a hero packet that starts with '{' (123) as a hunting panel request.
  do nextStatRequest = (nextStatRequest + 1) >>> 0; while ((nextStatRequest & 0xff) === 123);
  const id = nextStatRequest;
  return new Promise((resolve, reject) => {
    const stop = api.onPacket(bytes => {
      if (bytes[0] !== 123) return;
      let reply;
      try { reply = JSON.parse(new TextDecoder().decode(bytes)); } catch { return; }
      if (reply?.id !== id || !Number.isInteger(reply.added)) return;
      clearTimeout(timeout);
      stop();
      if (typeof reply.points === 'number' && Number.isSafeInteger(reply.points) && reply.points >= 0) {
        Hero.points = reply.points;
      }
      resolve(Math.max(0, reply.added));
    });
    const timeout = setTimeout(() => { stop(); reject(new Error('stat points request timed out')); }, 5000);
    // Up to 65535 in a u16; the five-digit box (up to 99999) needs the u32 form.
    const wide = amount > 0xffff;
    const bytes = new Uint8Array(wide ? 10 : 8);
    const view = new DataView(bytes.buffer);
    view.setUint32(0, id, true);
    bytes[4] = 5;
    bytes[5] = stat;
    if (wide) view.setUint32(6, Math.min(amount, 99999), true);
    else view.setUint16(6, amount, true);
    api.sendPacket(bytes);
  });
}
