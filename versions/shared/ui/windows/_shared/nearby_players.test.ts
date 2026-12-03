import { expect, it, vi } from 'vitest';
import { nearbyPlayers } from './nearby_players';

const entities = vi.hoisted(() => {
  const transform = { pos: { x: 10, z: 10 } };
  return [
    { localPlayer: true, netId: 1, transform },
    { npcType: 0, netId: 2, objectNameInWorld: 'Cursed Wizard', transform },
    { npcType: 250, netId: 3, objectNameInWorld: 'Merchant', transform },
    { netId: 4, objectNameInWorld: 'Elf', transform },
    { netId: 5, objectNameInWorld: 'Gone', transform, objOutOfScope: true },
    { netId: 6, objectNameInWorld: 'Far', transform: { pos: { x: 12, z: 32 } } },
  ];
});
vi.mock('@/ecs/current', () => ({ Ecs: { world: { mapIndex: 0, playerEntity: entities[0], playersQuery: { entities } } } }));
vi.mock('@/modules/social/social', () => ({ INVITE_RANGE_TILES: 1 }));

it('only lists other live, nearby player characters', () => {
  expect(nearbyPlayers().map(p => p.name)).toEqual(['Elf']);
});
