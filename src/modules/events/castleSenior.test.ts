import { describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  const g = globalThis as Record<string, unknown>;
  g.location ??= { href: 'http://localhost/', search: '', hostname: 'localhost', protocol: 'http:' };
});

// Skills first: they keep the app import cycle in order (versions/shared/skills/readme.md).
await import('@versions/shared/skills/skillVisuals');
const { CASTLE_GATE, GUARDIAN_STATUE, nextUpgrade, parseDefenseList, parseHuntGuard, parseTaxInfo, upgradeKinds } =
  await import('./castleSenior');

function view(bytes: number[]): DataView {
  return new DataView(new Uint8Array(bytes).buffer);
}

function u32(value: number): number[] {
  return [value & 0xff, (value >> 8) & 0xff, (value >> 16) & 0xff, (value >>> 24) & 0xff];
}

describe('the castle Senior', () => {
  it('reads the taxes and the treasury', () => {
    const taxes = parseTaxInfo(view([0xc1, 15, 0xb2, 0x08, 1, 2, 3, 0, 0, 0, 0, 0, 0x0f, 0x42, 0x40]));
    expect(taxes).toEqual({ chaos: 2, store: 3, treasury: 1_000_000 });
    expect(parseTaxInfo(view([0xc1, 7, 0xb2, 0x08, 0, 2, 3]))).toBeNull();
  });

  it('reads the Land of Trials fee and entrance from the extended answer', () => {
    const taxes = parseTaxInfo(view([0xc1, 20, 0xb2, 0x08, 1, 2, 3, 0, 0, 0, 0, 0, 0x0f, 0x42, 0x40, 0, 0x03, 0xd0, 0x90, 1]));
    expect(taxes).toEqual({ chaos: 2, store: 3, treasury: 1_000_000, huntFee: 250_000, huntPublic: true });
  });

  it('reads the gates and statues in their index order', () => {
    const entry = (number: number, index: number, defense: number, maxHp: number) => [
      ...u32(number), ...u32(index), ...u32(defense), ...u32(0), ...u32(maxHp), ...u32(maxHp), 80, 90, 1, 0,
    ];
    const bytes = [0xc2, 0, 68, 0xb3, 1, 0, 0, 0, ...u32(2), ...entry(CASTLE_GATE, 2, 1, 2_500_000), ...entry(CASTLE_GATE, 1, 0, 1_900_000)];
    const list = parseDefenseList(view(bytes));
    expect(list.map((n) => n.index)).toEqual([1, 2]);
    expect(list[1]).toMatchObject({ defenseLevel: 1, maxHp: 2_500_000, x: 80, y: 90, alive: true });
  });

  it('prices the next upgrade and stops at level 3', () => {
    const gate = { number: CASTLE_GATE, index: 1, defenseLevel: 0, regenLevel: 0, maxHp: 2_500_000, hp: 1, x: 0, y: 0, alive: true };
    expect(upgradeKinds(gate)).toEqual(['defense', 'life']);
    expect(nextUpgrade(gate, 'defense')).toEqual({ jewels: 2, zen: 3_000_000, level: 1 });
    expect(nextUpgrade(gate, 'life')).toEqual({ jewels: 3, zen: 1_000_000, level: 2 });
    expect(nextUpgrade({ ...gate, defenseLevel: 3 }, 'defense')).toBeNull();
    const statue = { ...gate, number: GUARDIAN_STATUE };
    expect(upgradeKinds(statue)).toEqual(['defense', 'regen', 'life']);
  });

  it('reads the Land of Trials guard: who asks, whether it is open and the fee', () => {
    const guard = parseHuntGuard(view([0xc1, 20, 0xb9, 0x03, 1, 1, 0, 0, ...u32(50_000), ...u32(300_000), ...u32(10_000)]));
    expect(guard).toEqual({ access: 'guest', open: true, fee: 50_000, maxFee: 300_000, step: 10_000 });
    expect(parseHuntGuard(view([0xc1, 6, 0xb9, 0x03, 2, 0])).access).toBe('alliance');
  });
});
