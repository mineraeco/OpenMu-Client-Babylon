import { expect, test } from 'bun:test';
import { serverPlayerCount } from './playerCount';

test('concurrent readers share one status request and only receive the aggregate', async () => {
  let hits = 0;
  const server = Bun.serve({ port: 0, hostname: '127.0.0.1', fetch() {
    hits++;
    return Response.json({ state: 'Online', players: 4, onlinePlayers: 2, playersList: ['one', 'two', '', 'offline'] });
  } });
  try {
    const count = serverPlayerCount(server.url.toString());
    expect(await Promise.all([count(), count()])).toEqual([2, 2]);
    expect(await count()).toBe(2);
    expect(hits).toBe(1);
  } finally {
    await server.stop(true);
  }
});

test('zero online is different from an unavailable or invalid reading', async () => {
  const read = (payload: object) => serverPlayerCount(
    'data:application/json,' + encodeURIComponent(JSON.stringify(payload))
  )();
  expect(await read({ state: 'Online', onlinePlayers: 0, players: 5 })).toBe(0);
  expect(await read({ state: 'Online', players: 5 })).toBeNull();
  expect(await read({ state: 'Offline', onlinePlayers: 0 })).toBeNull();
  expect(await read({ state: 'Online', onlinePlayers: -1 })).toBeNull();
  expect(await serverPlayerCount('data:text/plain,unavailable')()).toBeNull();
});
