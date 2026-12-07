import { describe, expect, it } from 'vitest';
import type { Entity } from '@/ecs/world';
import { isPartyKillHit } from './partyHit';

const monster = (dying?: { killedByHero: boolean }) => ({ npcType: 3, dying }) as unknown as Entity;

describe('a party member\'s killing hit', () => {
  it('is a hit on a monster someone else already killed', () => {
    expect(isPartyKillHit(monster({ killedByHero: false }))).toBe(true);
  });

  it("is not the hero's own hit, before or after the hero's kill", () => {
    expect(isPartyKillHit(monster())).toBe(false);
    expect(isPartyKillHit(monster({ killedByHero: true }))).toBe(false);
  });

  it('is never a hit on a player', () => {
    expect(isPartyKillHit({ dying: { killedByHero: false } } as unknown as Entity)).toBe(false);
  });
});
