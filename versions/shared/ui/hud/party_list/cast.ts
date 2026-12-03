import { BaseClass, getBaseClass, type CharacterClassNumber } from '@/core/types';
import type { World } from '@/ecs/world';
import { TELEPORT_ALLY } from '@/modules/skills/skillCasting';

// IsPartyMemberSkill: Heal, Defense, Damage, Teleport Ally, Soul Barrier, Thorns and Recover.
const MEMBER_SKILLS = new Set([26, 413, 27, 417, 423, 28, 420, 422, TELEPORT_ALLY, 16, 403, 404, 217, 234]);
const CASTERS = new Set([BaseClass.Elf, BaseClass.Wizard, BaseClass.Summoner]);

export function requestPartyCast(world: World | null | undefined, cls: CharacterClassNumber, skill: number, name: string): void {
  if (!world || !MEMBER_SKILLS.has(skill) || !CASTERS.has(getBaseClass(cls))) return;
  const target = world.playersQuery.entities.find(e =>
    e.objectNameInWorld?.trimEnd() === name.trimEnd() && e.netId !== undefined && e.npcType === undefined
    && !e.dying && !e.objOutOfScope && (e.localPlayer || e.visibility?.state === 'visible')
  );
  if (target && !(target.localPlayer && skill === TELEPORT_ALLY)) {
    world.castRequest = { target, point: null, forced: false };
  }
}
