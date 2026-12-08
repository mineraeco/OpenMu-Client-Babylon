import { describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  const g = globalThis as Record<string, unknown>;
  g.location ??= { href: 'http://localhost/', search: '', hostname: 'localhost', protocol: 'http:' };
});

// Skills first: they keep the app import cycle in order (versions/shared/skills/readme.md).
await import('@versions/shared/skills/skillVisuals');
const { EventBus } = await import('@/core/eventBus');
const { doppelgangerHud, doppelgangerLayer, installDoppelganger, phaseOf } = await import('./doppelganger');

installDoppelganger();

function packet(sub: number, ...body: number[]): DataView {
  const bytes = [0xc1, 4 + body.length, 0xbf, sub, ...body];
  return new DataView(new Uint8Array(bytes).buffer);
}

describe('the Doppelganger clock', () => {
  it('counts the phase from the start of play, one every three minutes', () => {
    expect(phaseOf(0)).toBe(1);
    expect(phaseOf(179)).toBe(1);
    expect(phaseOf(180)).toBe(2);
    expect(phaseOf(360)).toBe(3);
    expect(phaseOf(5000)).toBe(3);
  });

  it('reads the state, the time left and the monsters at the magic circle', () => {
    EventBus.emit('DoppelgangerStateUpdate', packet(0x10, 2));
    EventBus.emit('DoppelgangerPlayInfo', packet(0x12, 0x58, 0x02, 0, 0)); // 600 s
    EventBus.emit('DoppelgangerMonsterGoal', packet(0x14, 3, 1));
    EventBus.emit('DoppelgangerMonsterPosition', packet(0x0f, 9));
    doppelgangerLayer.update?.(0 as never, 200);

    const hud = doppelgangerHud();
    expect(hud.state).toBe('playing');
    expect(hud.seconds).toBe(400);
    expect(hud.phase).toBe(2);
    expect(hud.goal).toBe(1);
    expect(hud.maxGoal).toBe(3);
    expect(hud.lead).toBe(9);
  });

  it('stops the clock when the event ends', () => {
    EventBus.emit('DoppelgangerPlayInfo', packet(0x12, 0x58, 0x02, 0, 0));
    EventBus.emit('DoppelgangerStateUpdate', packet(0x10, 3));
    expect(doppelgangerHud().state).toBe('ended');
    expect(doppelgangerHud().seconds).toBe(0);
  });

  it('keeps the result across the warp out, then lets it go', () => {
    EventBus.emit('DoppelgangerResult', packet(0x13, 2, 0, 0, 0, 0, 0, 0, 0));
    doppelgangerLayer.reset?.();
    expect(doppelgangerHud().result).toBe('overrun');
    expect(doppelgangerHud().state).toBeNull();

    doppelgangerLayer.update?.(0 as never, 30);
    expect(doppelgangerHud().result).toBeNull();
  });
});
