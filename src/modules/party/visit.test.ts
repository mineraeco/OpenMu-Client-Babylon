import { Ecs } from '@/ecs/current';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const api = vi.hoisted(() => ({
  locate: vi.fn(), warp: vi.fn(), error: vi.fn(), loading: undefined as ((m: number) => void) | undefined, ready: undefined as ((map: number) => void) | undefined,
  hero: { name: 'Elf' }, members: [{ name: 'Knight' }], move: { point: { x: 0, y: 0 }, handled: true, sendToServer: false },
  pos: { x: 10, z: 10 }, path: vi.fn(), world: { mapIndex: 0 }, helper: { active: false, toggleMuHelper: vi.fn() },
}));
vi.mock('../mu_helper', () => ({ MuHelper: api.helper }));
vi.mock('./recruitment', () => ({ locatePartyMember: api.locate }));
vi.mock('../warp', () => ({ warpCommandRequest: api.warp, onMapChangeRequested(fn: (m: number) => void) {
  api.loading = fn; return () => { api.loading = undefined; };
}, onMapChanged(fn: (m: number) => void) {
  api.ready = fn; return () => { api.ready = undefined; };
} }));
vi.mock('../hero', () => ({ Hero: api.hero }));
vi.mock('../social/social', () => ({ Social: { partyMembers: api.members, errorMessage: api.error } }));
vi.mock('@/ecs/current', () => ({ Ecs: { world: Object.assign(api.world, {
  playerEntity: { transform: { pos: api.pos }, playerMoveTo: api.move }, pathfinder: { search: api.path },
}) } }));
const { PartyVisit } = await import('./visit');
beforeEach(() => {
  vi.useFakeTimers();
  api.world.mapIndex = 0;
  api.pos.x = api.pos.z = 10;
  api.move.handled = true;
  api.path.mockReturnValue([{ x: 10, y: 10 }, { x: 29, y: 19 }, { x: 30, y: 20 }]);
});
afterEach(() => { PartyVisit.cancel(); vi.clearAllMocks(); vi.useRealTimers(); });

it('uses a single normal Move, waits for the new map, then walks to an adjacent tile', async () => {
  api.locate.mockResolvedValue({ map: 2, x: 30, y: 20, warp: 8 });
  PartyVisit.start('Knight');
  await vi.advanceTimersByTimeAsync(0);
  expect(api.warp).toHaveBeenCalledTimes(1);
  expect(api.warp).toHaveBeenCalledWith(8);
  expect(api.move.handled).toBe(true);
  api.loading?.(2);
  await vi.advanceTimersByTimeAsync(45000);
  expect(PartyVisit.target).toBe('Knight');
  api.world.mapIndex = 2;
  api.locate.mockResolvedValue({ map: 2, x: 30, y: 20, warp: null });
  const world = Ecs.world;
  const original = world?.playerEntity;
  if (!world || !original) throw new Error('Missing test hero');
  const refreshed = { ...original, playerMoveTo: { ...original.playerMoveTo, point: { x: 0, y: 0 } } };
  api.locate.mockImplementationOnce(async () => {
    // The server announces the hero again after client-ready, while locate is pending.
    Object.assign(world, { playerEntity: refreshed });
    return { map: 2, x: 30, y: 20, warp: null };
  });
  api.ready?.(2);
  await vi.advanceTimersByTimeAsync(0);
  expect(refreshed.playerMoveTo).toMatchObject({ handled: false, sendToServer: true, point: { x: 29, y: 19 } });
  Object.assign(world, { playerEntity: original });
  expect(original.playerMoveTo.handled).toBe(true);
  api.pos.x = 29; api.pos.z = 19;
  await vi.advanceTimersByTimeAsync(3000);
  expect(PartyVisit.target).toBeNull();
});

it('does not walk for disconnected members or use a reply after manual cancellation', async () => {
  api.locate.mockResolvedValueOnce(null);
  PartyVisit.start('Knight');
  await vi.advanceTimersByTimeAsync(0);
  expect(api.error).toHaveBeenCalled();
  expect(api.move.handled).toBe(true);
  let resolve!: (v: unknown) => void;
  api.locate.mockReturnValueOnce(new Promise(r => { resolve = r; }));
  PartyVisit.start('Knight');
  PartyVisit.cancel();
  resolve({ map: 2, x: 30, y: 20, warp: 8 });
  await vi.advanceTimersByTimeAsync(0);
  expect(api.warp).not.toHaveBeenCalled();
});

it('refuses a route that cannot reach the member and never retries a refused warp', async () => {
  api.path.mockReturnValue([{ x: 10, y: 10 }]);
  api.locate.mockResolvedValueOnce({ map: 0, x: 90, y: 90, warp: null });
  PartyVisit.start('Knight');
  await vi.advanceTimersByTimeAsync(0);
  expect(api.move.handled).toBe(true);
  expect(PartyVisit.target).toBeNull();
  api.locate.mockResolvedValue({ map: 2, x: 30, y: 20, warp: 8 });
  PartyVisit.start('Knight');
  await vi.advanceTimersByTimeAsync(60000);
  expect(api.warp).toHaveBeenCalledTimes(1);
  expect(PartyVisit.target).toBeNull();
});

it('starts the helper once the hero stands next to the member', async () => {
  api.locate.mockResolvedValue({ map: 0, x: 11, y: 10, warp: null });
  api.helper.active = false;
  PartyVisit.start('Knight');
  await vi.advanceTimersByTimeAsync(0);
  expect(api.helper.toggleMuHelper).toHaveBeenCalledTimes(1);
  expect(PartyVisit.target).toBeNull();
});

it('leaves a running helper alone on arrival', async () => {
  api.locate.mockResolvedValue({ map: 0, x: 11, y: 10, warp: null });
  api.helper.active = true;
  PartyVisit.start('Knight');
  await vi.advanceTimersByTimeAsync(0);
  expect(api.helper.toggleMuHelper).not.toHaveBeenCalled();
  api.helper.active = false;
});
