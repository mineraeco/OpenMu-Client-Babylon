import type { Entity } from '@/ecs/world';

/**
 * MekkaMU shows a party member's killing hit to the rest of the party. The server sends it after
 * the kill packet, so it lands on a monster already dying by someone else's hand; the hero's own
 * hits always come before their kill. Such a hit is only shown, apart from the hero's damage, and
 * never counts as the hero's (MU Helper DPS). The S6E3 hit packet carries no health status, so the
 * order is the only sign the client gets.
 */
export function isPartyKillHit(target: Pick<Entity, 'npcType' | 'dying'>): boolean {
  return target.npcType !== undefined && !!target.dying && !target.dying.killedByHero;
}
