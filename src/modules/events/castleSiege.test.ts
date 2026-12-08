import { describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  const g = globalThis as Record<string, unknown>;
  g.location ??= { href: 'http://localhost/', search: '', hostname: 'localhost', protocol: 'http:' };
});

// Skills first: they keep the app import cycle in order (versions/shared/skills/readme.md).
await import('@versions/shared/skills/skillVisuals');
const { parseSiegeGuilds, parseSiegeRegistration, parseSiegeStatus, signOfLordSlot } = await import('./castleSiege');

function bytes(length: number, fill: (view: DataView) => void): DataView {
  const view = new DataView(new ArrayBuffer(length));
  fill(view);
  return view;
}

function writeString(view: DataView, at: number, text: string): void {
  for (let i = 0; i < text.length; i++) view.setUint8(at + i, text.charCodeAt(i));
}

describe('castle siege answers', () => {
  it('reads the status from the documented offsets (C1 B2 00)', () => {
    const view = bytes(46, v => {
      v.setUint8(4, 1);
      v.setUint8(5, 1); // RegisterGuild
      v.setUint16(6, 2026, false); v.setUint8(8, 12); v.setUint8(9, 7); v.setUint8(10, 0); v.setUint8(11, 0);
      v.setUint16(12, 2026, false); v.setUint8(14, 12); v.setUint8(15, 9);
      v.setUint16(18, 2026, false); v.setUint8(20, 12); v.setUint8(21, 12); v.setUint8(22, 20);
      writeString(v, 24, 'Mekka');
      writeString(v, 32, 'Senhor');
      v.setUint32(42, 3725, false);
    });
    expect(parseSiegeStatus(view)).toEqual({
      state: 'registerGuild',
      stateStart: { year: 2026, month: 12, day: 7, hour: 0, minute: 0 },
      stateEnd: { year: 2026, month: 12, day: 9, hour: 0, minute: 0 },
      siegeStart: { year: 2026, month: 12, day: 12, hour: 20, minute: 0 },
      ownerGuild: 'Mekka',
      ownerMaster: 'Senhor',
      remainingSeconds: 3725,
    });
    expect(parseSiegeStatus(bytes(46, () => {}))).toBeNull();
  });

  it('reads the guild registration with its marks (C1 B2 03)', () => {
    const view = bytes(19, v => {
      v.setUint8(4, 1);
      writeString(v, 5, 'Mekka');
      v.setUint32(13, 12, false);
      v.setUint8(18, 2);
    });
    expect(parseSiegeRegistration(view)).toEqual({ registered: true, guildName: 'Mekka', marks: 12, givingUp: false, rank: 2 });
  });

  it('reads the registered guilds from offset 12, most marks first (C2 B4)', () => {
    const view = bytes(12 + 2 * 14, v => {
      v.setUint8(4, 1);
      v.setUint32(8, 2, true);
      writeString(v, 12, 'Alpha'); v.setUint32(20, 3, false); v.setUint8(25, 1);
      writeString(v, 26, 'Beta'); v.setUint32(34, 9, false); v.setUint8(38, 1); v.setUint8(39, 2);
    });
    expect(parseSiegeGuilds(view)).toEqual([
      { name: 'Beta', marks: 9, givingUp: true, sequence: 2 },
      { name: 'Alpha', marks: 3, givingUp: false, sequence: 1 },
    ]);
  });

  it('finds the Sign of Lord, the level 3 Rena item', () => {
    expect(signOfLordSlot([null, { group: 14, num: 21, lvl: 0 }, { group: 14, num: 21, lvl: 3 }])).toBe(2);
    expect(signOfLordSlot([{ group: 14, num: 21 }])).toBe(-1);
  });
});
