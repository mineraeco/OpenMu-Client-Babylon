import { afterEach, expect, it, vi } from 'vitest';
import { installRecruitment, requestRecruitment } from './recruitment';

afterEach(() => {
  installRecruitment();
  vi.useRealTimers();
});

it('isolates an outstanding refresh from the join response and cleans up both subscriptions', async () => {
  const handlers = new Set<(bytes: Uint8Array) => void>();
  const ids: number[] = [];
  installRecruitment({
    onPacket(fn) { handlers.add(fn); return () => { handlers.delete(fn); }; },
    sendPacket(bytes) { ids.push(JSON.parse(new TextDecoder().decode(bytes)).id); },
  });
  const first = requestRecruitment({ op: 'list' });
  const second = requestRecruitment({ op: 'join', target: 'Knight' });
  for (const id of [...ids].reverse()) {
    const data = new TextEncoder().encode(JSON.stringify({ id, result: true, openings: [] }));
    for (const accept of handlers) accept(data);
  }
  expect((await first).id).toBe(ids[0]);
  expect((await second).id).toBe(ids[1]);
  expect(handlers.size).toBe(0);
});

it('releases a pending invitation listener if the game channel stops answering', async () => {
  vi.useFakeTimers();
  const stop = vi.fn();
  installRecruitment({ onPacket: () => stop, sendPacket: () => {} });
  const expired = expect(requestRecruitment({ op: 'list' })).rejects.toThrow('timed out');
  await vi.advanceTimersByTimeAsync(5000);
  await expired;
  expect(stop).toHaveBeenCalledOnce();
});
