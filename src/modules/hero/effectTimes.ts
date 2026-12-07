import { makeAutoObservable, reaction } from 'mobx';
import { AppState, UIState } from '@/controllers/interface/uiState';
import type { InProcessApi } from '../_api/host';
import { setBuffTime } from '../skills/buffs';
import { HeroSkills } from '../skills/state';

/**
 * Ours (the original has no such query): the hero's effects and those of the party members on this
 * server, with the seconds each has left, from the server half of the hero module (request 4). The
 * hero's times feed the buff bar's countdown (`setBuffTime`), so a recast renews it and a buff cast by
 * someone else counts with the caster's duration, not the hero's own energy. The members' effects are
 * counted down here and dropped at zero, also for members out of sight.
 */

/** How often the times are asked for; the countdown in between is local. */
const POLL_MS = 2000;
/** A buff that changed asks again soon, so a recast shows its new time right away. */
const CHANGE_DELAY_MS = 250;

export type MemberEffect = { id: number; endsAt: number | null; total: number | null };

type WireEffect = { id: number; left: number | null; total?: number | null };

function validEffects(value: unknown): WireEffect[] {
  if (!Array.isArray(value)) return [];
  return value.filter((e): e is WireEffect => Number.isInteger(e?.id) && e.id > 0
    && (e.left === null || (Number.isFinite(e.left) && e.left >= 0)));
}

export const PartyEffects = new (class {
  /** Member name → effects with the wall-clock moment each one ends. */
  byMember = new Map<string, MemberEffect[]>();
  /** The wall clock, ticked once a second, so countdowns re-render. */
  now = Date.now();

  constructor() {
    makeAutoObservable(this);
  }

  apply(party: unknown, receivedAt: number) {
    const next = new Map<string, MemberEffect[]>();
    if (Array.isArray(party)) {
      for (const member of party) {
        if (typeof member?.name !== 'string') continue;
        next.set(member.name.trimEnd(), validEffects(member.effects).map(e => ({
          id: e.id,
          endsAt: e.left === null ? null : receivedAt + e.left * 1000,
          total: typeof e.total === 'number' && Number.isFinite(e.total) && e.total > 0 ? e.total : null,
        })));
      }
    }
    this.byMember = next;
  }

  tick(now: number) {
    this.now = now;
  }

  /** The member's effects still running, in the order the server keeps them. */
  effectsOf(name: string): MemberEffect[] {
    return (this.byMember.get(name.trimEnd()) ?? []).filter(e => e.endsAt === null || e.endsAt > this.now);
  }

  clear() {
    this.byMember = new Map();
  }
})();

/** Seconds left of a member's effect, or null when it has no end. */
export function memberEffectSeconds(effect: MemberEffect, now: number): number | null {
  return effect.endsAt === null ? null : Math.max(0, Math.ceil((effect.endsAt - now) / 1000));
}

let nextRequest = 0x40000000;

export function installEffectTimes(api?: InProcessApi): void {
  if (!api) return;
  let request = 0;
  api.onPacket(bytes => {
    if (bytes[0] !== 123) return;
    let reply;
    try { reply = JSON.parse(new TextDecoder().decode(bytes)); } catch { return; }
    if (reply?.id !== request || !Array.isArray(reply.effects)) return;
    for (const effect of validEffects(reply.effects)) {
      if (effect.left !== null && effect.left > 0) setBuffTime(effect.id, effect.left);
    }
    PartyEffects.apply(reply.party, Date.now());
  });
  const ask = () => {
    if (AppState.uiState !== UIState.World) return;
    request = nextRequest = (nextRequest + 1) >>> 0;
    const bytes = new Uint8Array(5);
    new DataView(bytes.buffer).setUint32(0, request, true);
    bytes[4] = 4;
    api.sendPacket(bytes);
  };
  let soon: ReturnType<typeof setTimeout> | undefined;
  reaction(() => HeroSkills.buffs, () => {
    clearTimeout(soon);
    soon = setTimeout(ask, CHANGE_DELAY_MS);
  });
  api.onMapChange(() => { PartyEffects.clear(); ask(); });
  setInterval(ask, POLL_MS);
  setInterval(() => PartyEffects.tick(Date.now()), 1000);
}
