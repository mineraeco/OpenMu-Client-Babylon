import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  const g = globalThis as Record<string, unknown>;
  g.location ??= { href: 'http://localhost/', search: '', hostname: 'localhost', protocol: 'http:' };
});

// Skills first: they keep the app import cycle in order (versions/shared/skills/readme.md).
await import('@versions/shared/skills/skillVisuals');
const { ENUM_WORLD } = await import('@/core/types');
const { installHunting } = await import('../hero/hunting');
const { Notices } = await import('../chat/notices');
const { setNotificationSink } = await import('../chat/notify');
const { setGameOption } = await import('@/controllers/settings');
const { acceptChallenge, coliseumBoard, coliseumEnemyId, coliseumFight, coliseumInvites, coliseumLayer, coliseumWatch, installColiseum, openChallenge, placeBet, toggleColiseum } = await import('./coliseum');

const board = { challenges: [{ id: 4, name: 'Rival', target: null, stake: 100, mine: false, forMe: false, seconds: 500 }], fights: [], wcoin: 300, maxStake: 10000, maxBet: 10000, rounds: 3, minutes: 5, waitSeconds: 120, startSeconds: 60 };
const sent: Array<Record<string, unknown>> = [];
const listeners: Array<(packet: Uint8Array) => void> = [];
const deliver = (data: object) => {
  for (const listener of listeners) listener(new TextEncoder().encode(JSON.stringify(data)));
};
installHunting({
  onPacket(callback: (packet: Uint8Array) => void) { listeners.push(callback); return () => {}; },
  sendPacket(packet: Uint8Array) {
    const command = JSON.parse(new TextDecoder().decode(packet));
    sent.push(command);
    if (command.op === 'coliseumBet') deliver({ id: command.id, refusal: command.stake > 500 ? 'bet' : null, bet: true });
    else deliver({ id: command.id, refusal: command.op === 'coliseumOpen' ? 'wcoin' : null, board });
  },
} as never);
installColiseum();

const fight = { round: 1, rounds: 3, enemy: 'Rival', enemyId: 77, wins: [0, 0], seconds: 300, countdown: 5, stake: 100, result: null, prize: 0 };

const pass = (map: (typeof ENUM_WORLD)[keyof typeof ENUM_WORLD], seconds: number) => {
  vi.setSystemTime(Date.now() + seconds * 1000);
  coliseumLayer.update?.(map, 0);
};

describe('the coliseum', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it('opens from the side rail, sends the commands and closes on an accepted challenge', async () => {
    toggleColiseum(true);
    await vi.waitFor(() => expect(coliseumBoard()).toMatchObject({ wcoin: 300 }));
    expect(sent.at(-1)).toMatchObject({ op: 'coliseum' });
    expect(await openChallenge(500, ' Someone ')).toBe(false);
    expect(sent.at(-1)).toMatchObject({ op: 'coliseumOpen', stake: 500, name: 'Someone' });
    await acceptChallenge(4);
    expect(sent.at(-1)).toMatchObject({ op: 'coliseumAccept', challenge: 4 });
    expect(coliseumBoard()).toBeNull();
  });

  it('counts down, lets the hero swing at the enemy and keeps the result for a while', () => {
    deliver({ coliseum: { fight: { ...fight, phase: 'countdown' } } });
    pass(ENUM_WORLD.WD_83COLISEUM, 2);
    expect(coliseumFight()).toMatchObject({ countdown: 3, seconds: 298 });
    expect(coliseumEnemyId()).toBe(77);
    deliver({ coliseum: { fight: { ...fight, phase: 'fight', countdown: 0 } } });
    expect(coliseumFight()?.go).toBe(true);
    deliver({ coliseum: { fight: { ...fight, phase: 'round', wins: [1, 0] } } });
    expect(coliseumFight()?.roundMine).toBe(true);
    deliver({ coliseum: { fight: { ...fight, phase: 'ended', wins: [2, 0], result: 'win', prize: 200 } } });
    expect(coliseumEnemyId()).toBeNull();
    pass(ENUM_WORLD.WD_0LORENCIA, 5);
    expect(coliseumFight()).toMatchObject({ fight: { result: 'win', prize: 200 } });
    pass(ENUM_WORLD.WD_0LORENCIA, 6);
    expect(coliseumFight()).toBeNull();
  });

  it('ends a fight the hero left', () => {
    deliver({ coliseum: { fight: { ...fight, phase: 'fight' } } });
    pass(ENUM_WORLD.WD_0LORENCIA, 1);
    expect(coliseumFight()).not.toBeNull();
    pass(ENUM_WORLD.WD_0LORENCIA, 6);
    expect(coliseumFight()).toBeNull();
  });

  it('shows a challenge to click until it expires, and none when the notices are off', () => {
    deliver({ coliseum: { notice: { kind: 'open', id: 9, name: 'Rival', target: null, stake: 0, seconds: 120 } } });
    expect(coliseumInvites()).toMatchObject([{ id: 9, kind: 'open' }]);
    setGameOption('coliseumNotices', false);
    expect(coliseumInvites()).toEqual([]);
    setGameOption('coliseumNotices', true);
    pass(ENUM_WORLD.WD_0LORENCIA, 121);
    expect(coliseumInvites()).toEqual([]);
  });

  it('lets a spectator watch and bet', async () => {
    const watch = { id: 3, phase: 'fight', round: 1, rounds: 3, names: ['A', 'B'], wins: [0, 0], seconds: 200, countdown: 0, stake: 0, result: null, betsOpen: true, maxBet: 500, wcoin: 900, pool: [0, 0], bet: null, payout: 0 };
    deliver({ coliseum: { watch } });
    expect(coliseumWatch()).toMatchObject({ watch: { names: ['A', 'B'] }, seconds: 200 });
    expect(await placeBet(3, 1, 900)).toBe(false);
    expect(await placeBet(3, 1, 100)).toBe(true);
    expect(sent.at(-1)).toMatchObject({ op: 'coliseumBet', challenge: 3, side: 1, stake: 100 });
    deliver({ coliseum: { watch: { ...watch, phase: 'ended', result: 'second', bet: { side: 1, amount: 100 }, payout: 300 } } });
    deliver({ coliseum: { watch: null } });
    expect(coliseumWatch()).toMatchObject({ watch: { payout: 300 } });
    pass(ENUM_WORLD.WD_0LORENCIA, 11);
    expect(coliseumWatch()).toBeNull();
  });

  it('tells who bet from the window how the bet went, even with the notices off', () => {
    const texts: string[] = [];
    setNotificationSink(text => texts.push(text));
    setGameOption('coliseumNotices', false);
    deliver({ coliseum: { notice: { kind: 'bet', name: 'A', target: 'B', stake: 100, payout: 250, draw: false } } });
    setGameOption('coliseumNotices', true);
    expect(texts.join(' ')).toContain('250');
  });

  it('tells the whole server about a result', () => {
    const create = vi.spyOn(Notices, 'create').mockImplementation(() => {});
    deliver({ coliseum: { notice: { kind: 'result', name: 'Rival', target: 'Hero', stake: 0, wins: [2, 1], draw: false } } });
    const text = create.mock.calls.map(call => call[0]).join(' ');
    expect(text).toContain('Rival');
    expect(text).toContain('Hero');
    expect(text).toContain('2 x 1');
    create.mockRestore();
  });
});
