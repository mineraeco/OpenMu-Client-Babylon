import type { Entity } from '@/ecs/world';

/**
 * When each monster last swung at the hero, from the target of its attack or skill animation
 * (0x18 / 0x69 name the victim). The MU Helper reads it: a monster that hits the hero stands within
 * its own attack range of the hero's server position, even when the client draws it further away.
 */
let attackedAt = new WeakMap<Entity, number>();

export function markHeroAttacker(monster: Entity, now = performance.now()): void {
  attackedAt.set(monster, now);
}

/** The time of the monster's last swing at the hero, or undefined. */
export function heroAttackedAt(monster: Entity): number | undefined {
  return attackedAt.get(monster);
}

export function resetHeroAttackers(): void {
  attackedAt = new WeakMap();
}
