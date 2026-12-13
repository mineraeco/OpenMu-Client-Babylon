import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  const g = globalThis as Record<string, unknown>;
  g.location ??= { href: 'http://localhost/', search: '', hostname: 'localhost', protocol: 'http:' };
});

// Skills first: they keep the app import cycle in order (versions/shared/skills/readme.md).
await import('@versions/shared/skills/skillVisuals');
const { ENUM_WORLD } = await import('@/core/types');
const { installHunting } = await import('../hero/hunting');
const { enterTower, installTower, towerBanner, towerClock, towerEntrance, towerLayer } = await import('./tower');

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
    if (command.op === 'towerEnter') deliver({ id: command.id, refusal: null });
  },
} as never);
installTower();

const visit = { inside: true, floor: 3, level: 6, boss: false, remaining: 10, seconds: 300, reward: null };

const pass = (map: (typeof ENUM_WORLD)[keyof typeof ENUM_WORLD], seconds: number) => {
  vi.setSystemTime(Date.now() + seconds * 1000);
  towerLayer.update?.(map, 0);
};

describe('the infinite tower', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it('opens the window of its NPC and closes it once the server lets the hero in', async () => {
    deliver({ tower: { inside: false, best: 2, floor: 3, level: 6, boss: false, monsters: 10, seconds: 300, wcoin: 25, paid: false, items: [] } });
    expect(towerEntrance()).toMatchObject({ floor: 3, level: 6 });
    expect(towerLayer.state()).toEqual({ open: true, running: false });
    await enterTower();
    expect(sent.at(-1)).toMatchObject({ op: 'towerEnter' });
    expect(towerEntrance()).toBeNull();
  });

  it('counts the seconds of a floor and ends with the map', () => {
    deliver({ tower: { ...visit, phase: 'fight' } });
    pass(ENUM_WORLD.WD_82TOWER, 10);
    expect(towerClock()).toMatchObject({ seconds: 290, visit: { remaining: 10 } });
    pass(ENUM_WORLD.WD_0LORENCIA, 1);
    expect(towerClock()).toBeNull();
  });

  it('puts the cleared floor and its prize in the middle of the screen for a few seconds', () => {
    const reward = { wCoin: 25, items: [] };
    deliver({ tower: { ...visit, floor: 7, phase: 'fight' } });
    deliver({ tower: { ...visit, floor: 7, phase: 'cleared', remaining: 0, reward } });
    expect(towerBanner()).toMatchObject({ floor: 7, reward });
    pass(ENUM_WORLD.WD_82TOWER, 4);
    deliver({ tower: { ...visit, floor: 7, phase: 'cleared', remaining: 0, reward } });
    pass(ENUM_WORLD.WD_82TOWER, 3);
    expect(towerBanner()).toBeNull();
  });

  it('takes the banner away as soon as the next floor starts', () => {
    deliver({ tower: { ...visit, floor: 8, phase: 'cleared', remaining: 0, reward: { wCoin: 25, items: [] } } });
    expect(towerBanner()).not.toBeNull();
    deliver({ tower: { ...visit, floor: 9, phase: 'entrance' } });
    expect(towerBanner()).toBeNull();
  });

  it('keeps the line of a lost floor for a while back in town', () => {
    deliver({ tower: { ...visit, phase: 'lost', seconds: 0 } });
    pass(ENUM_WORLD.WD_0LORENCIA, 11);
    expect(towerClock()?.visit.phase).toBe('lost');
    pass(ENUM_WORLD.WD_0LORENCIA, 2);
    expect(towerClock()).toBeNull();
  });
});
