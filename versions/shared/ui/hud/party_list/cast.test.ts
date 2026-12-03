import { expect, it } from 'vitest';
import { CharacterClassNumber } from '@/core/types';
import type { World } from '@/ecs/world';
import { requestPartyCast } from './cast';

function scene() {
  const entity = (name: string) => ({ objectNameInWorld: name, visibility: { state: 'visible' }, netId: 5 });
  const mage = { ...entity('Mage'), localPlayer: true };
  const ally = entity('Elf ');
  const far = { ...entity('Far'), objOutOfScope: true };
  const dead = { ...entity('Dead'), dying: {} };
  const hidden = { ...entity('Hidden'), visibility: { state: 'hidden' } };
  const world = { playersQuery: { entities: [mage, ally, far, dead, hidden] }, castRequest: null } as unknown as World;
  return { world, ally, mage };
}

it.each([[CharacterClassNumber.FairyElf, 27], [CharacterClassNumber.DarkWizard, 16]])(
  'aims support skill %s/%s at the player selected by name', (cls, skill) => {
    const { world, ally } = scene();
    requestPartyCast(world, cls, skill, 'Elf');
    expect(world.castRequest?.target).toBe(ally);
  }
);

it('allows an explicit self buff and rejects hostile skills and unavailable members', () => {
  const { world, mage } = scene();
  requestPartyCast(world, CharacterClassNumber.DarkWizard, 16, 'Mage');
  expect(world.castRequest?.target).toBe(mage);
  world.castRequest = null;
  for (const member of ['Far', 'Dead', 'Hidden', 'Missing']) {
    requestPartyCast(world, CharacterClassNumber.DarkWizard, 16, member);
    expect(world.castRequest).toBeNull();
  }
  requestPartyCast(world, CharacterClassNumber.DarkWizard, 1, 'Elf');
  expect(world.castRequest).toBeNull();
});
