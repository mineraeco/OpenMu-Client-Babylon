import { World as Entities } from 'miniplex';
import { afterEach, expect, it, vi } from 'vitest';
import { petSpec } from '@/controllers/pets';
import { Drops } from '../../modules/drops';
import { MuHelper, MuHelperState } from '../../modules/mu_helper/state';
import { defaultMuHelperConfig } from '../../modules/mu_helper/config';
import type { Entity, World } from '../world';
import { PetSystem } from './petSystem';

vi.mock('../../modules/mu_helper/state', () => ({ MuHelper: { active: false }, MuHelperState: { config: { obtainRange: 8 } } }));
vi.mock('../../modules/drops', () => ({ Drops: { pickupItemRequest: vi.fn() } }));
vi.mock('../../controllers/sound/ui', () => ({ playUiSound: vi.fn(), uiLayer: {} }));
vi.hoisted(() => vi.stubGlobal('location', new URL('http://localhost/online')));

function panda() {
  const world = Object.assign(new Entities<Entity>(), { mapIndex: 0, pickupTarget: null });
  const transform = () => ({ pos: { x: 20, y: 0, z: 20 }, rot: { x: 0, y: 0, z: 0 }, scale: 1 });
  const owner = { localPlayer: true, transform: transform() };
  const pile = world.add({ netId: 77, worldIndex: 0, transform: transform(),
    droppedItem: { isMoney: true, group: 14, num: 15 } } as Entity);
  world.add({ transform: transform(), petActor: { owner, kind: 'follower', yaw: 0, dir: { x: 0, y: 0, z: 0 },
    follow: petSpec({ group: 13, num: 80 })?.follow,
    collect: { state: 'get', target: pile, x: 20, z: 20, since: 0 } } } as Entity);
  const update = PetSystem(world as World).update;
  if (!update) throw new Error('Missing pet update');
  const request = vi.spyOn(Drops, 'pickupItemRequest').mockImplementation(() => {});
  const tick = () => { for (let i = 0; i < 200; i++) update(0.1); };
  return { tick, request };
}

afterEach(() => {
  vi.restoreAllMocks();
  MuHelper.active = false;
  MuHelperState.config = defaultMuHelperConfig();
});

it.each([false, true])('collects pet Zen independently of the helper filter (selected=%s)', selected => {
  MuHelper.active = true;
  Object.assign(MuHelperState.config, { pickAllItems: false, pickSelectedItems: selected, pickZen: false });
  const { tick, request } = panda();
  tick();
  expect(request.mock.calls).toEqual([[77]]);
});

it.each([[true, true, false], [true, false, true], [false, false, false]])(
  'requests a lingering pile only once (helper=%s, all=%s, selected Zen=%s)', (active, all, zen) => {
    MuHelper.active = active;
    Object.assign(MuHelperState.config, { pickAllItems: all, pickSelectedItems: zen, pickZen: zen });
    const { tick, request } = panda();
    tick();
    expect(request.mock.calls).toEqual([[77]]);
  }
);
