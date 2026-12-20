import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import type { MuHelperConfig } from './config';
import type { Item } from '../../ecs/world';
import type { Entity, World } from '../../ecs/world';

const watched: string[] = [];
const on = vi.hoisted(() => ({ module: false, helper: { active: false }, state: {} as Record<string, unknown> }));
vi.mock('../module', () => ({ moduleOn: (id: string) => id !== 'mu_helper' || on.module }));
/** The item file row the pickup filter reads the drop's name from. */
vi.mock('@/controllers/item_rules', async importOriginal => {
  const real = await importOriginal<typeof import('@/controllers/item_rules')>();
  return { ...real, itemDef: (g: number, i: number) => (g === 6 && i === 4 ? { name: 'Guardian Shield', group: 6, index: 4, slot: 1 } : real.itemDef(g, i)) };
});
vi.mock('@/controllers/assets/mu', async importOriginal => {
  const real = await importOriginal<typeof import('@/controllers/assets/mu')>();
  return { ...real, localisedItemName: () => 'Escudo Guardião' };
});
vi.mock('./state', () => ({
  ensureMuHelperWatching: () => watched.push('watch'),
  MuHelperState: on.state,
  MuHelper: on.helper,
}));

// The setup file's maps already loaded the loop against the real modules: load
// it again, on a fresh version handle, so the two mocks above are what it sees.
vi.stubGlobal('location', { search: '', hostname: 'localhost', href: 'http://localhost/' });
vi.resetModules();
await (await import('../../version')).loadGameVersion('season6');
const { updateMuHelperLoop } = await import('./loop');
const { defaultMuHelperConfig } = await import('./config');
const { HeroSkills } = await import('../skills');
const { GameOptions } = await import('@/controllers/settings');
const { markHeroAttacker, resetHeroAttackers } = await import('../combat/heroAttackers');
const { SKILL_DEFINITIONS, skillDefinition } = await import('@versions/shared/skills/skillsDatabase');
const { RageAttackRangeRequestPacket, RageAttackRequestPacket, AreaSkillPacket, TargetedSkillPacket } =
  await import('@versions/shared/packets/ClientToServerPackets');

describe('updateMuHelperLoop', () => {
  it('does nothing while the mu_helper module is off', () => {
    updateMuHelperLoop({} as World, 1);
    expect(watched).toEqual([]);
  });

  it('lets go of the cast, the swing and the pickup it was on when switched off', () => {
    on.module = true;
    const hero = { transform: { pos: { x: 10, z: 10 } }, attributeSystem: { isAboveZero: () => false } };
    const world = {
      playerEntity: hero,
      mapIndex: 0,
      castRequest: { target: null, point: { x: 12, y: 12 } },
      attackTarget: {},
      pickupTarget: {},
    } as unknown as World;
    on.helper.active = true;
    updateMuHelperLoop(world, 0.1);
    on.helper.active = false;
    updateMuHelperLoop(world, 0.1);
    expect([world.castRequest, world.attackTarget, world.pickupTarget]).toEqual([null, null, null]);
  });

  /** One helper tick with `buff` in the first buff slot and the hero wearing `effects`: whether it cast. */
  function buffTick(buff: number, effects: number[]): boolean {
    on.module = true;
    on.state.config = { ...defaultMuHelperConfig(), buffs: [buff, 0, 0] };
    HeroSkills.setSkillList([{ index: 0, number: buff, level: 0 }]);
    const hero = {
      transform: { pos: { x: 10, z: 10 } },
      attributeSystem: { isAboveZero: () => false },
      buffs: new Set(effects),
    };
    const world = {
      playerEntity: hero,
      mapIndex: 0,
      castRequest: null,
      pickupTarget: null,
      netObjsQuery: { entities: [] },
      playersQuery: { entities: [] },
    } as unknown as World;
    on.helper.active = true;
    updateMuHelperLoop(world, 0.3);
    const cast = world.castRequest !== null;
    on.helper.active = false;
    updateMuHelperLoop(world, 0.3);
    return cast;
  }

  function hunt(skill: number, options: Partial<MuHelperConfig> = {}) {
    const mob = (netId: number, x: number) => ({
      netId, npcType: 3, transform: { pos: { x, z: 10 } }, worldIndex: 0, dying: false,
    });
    const first = mob(11, 11);
    const other = mob(12, 10);
    const entities = [first];
    const hero = { transform: { pos: { x: 10, z: 10 } }, attributeSystem: { isAboveZero: () => false } };
    const world = { playerEntity: hero, mapIndex: 0, getTerrainFlag: () => 0,
      castRequest: null, attackTarget: null, netObjsQuery: { entities } } as unknown as World;
    on.state.config = { ...defaultMuHelperConfig(), huntingRange: 6, skills: [skill, 0, 0], fallbackBasicAttack: true, ...options };
    HeroSkills.setSkillList(skill ? [{ number: skill, index: 0, level: 0 }] : []);
    on.module = true;
    on.helper.active = true;
    const tick = () => updateMuHelperLoop(world, 0.25);
    return { world, hero, first, other, entities, tick,
      target: () => skill ? world.castRequest?.target : world.attackTarget,
      stop: () => { on.helper.active = false; tick(); } };
  }

  it.each([
    [263, 5], [559, 5], [264, 4], // RF: Dark Side, its master version and Dragon Roar
    [9, 8], [41, 3], [24, 7], [55, 3], [78, 7], [215, 7], // DW, DK, Elf, MG, DL and Summoner
    [0, 3], // Physical attack without a skill
  ])(
    'replaces a fleeing target with one in reach for attack %i', (skill, distance) => {
      const h = hunt(skill);
      try {
        h.tick();
        expect(h.target()).toBe(h.first);
        h.other.transform.pos.x = 9; // Same distance: keep the current target.
        h.entities.push(h.other);
        h.tick();
        expect(h.target()).toBe(h.first);
        h.first.transform.pos.x = 10 + distance;
        h.tick();
        expect(h.target()).toBe(h.other);
      } finally { h.stop(); }
    });

  it.each([[24], [0]])('never hunts a summoned monster, its own or another player\'s (attack %i)', skill => {
    const h = hunt(skill);
    try {
      Object.assign(h.first, { summonedBy: 'someElf' });
      h.tick();
      expect(h.target() ?? null).toBeNull();
      h.entities.push(h.other);
      h.tick();
      expect(h.target()).toBe(h.other);
    } finally { h.stop(); }
  });

  it('lets go of a request it cannot see through after 8 s without damage, as switching it off and on does', () => {
    const h = hunt(24);
    const now = vi.spyOn(Date, 'now').mockReturnValue(1_000_000);
    try {
      const held = { target: h.first, point: { x: 11, y: 10 } };
      h.world.castRequest = held as unknown as World['castRequest'];
      h.tick();
      now.mockReturnValue(1_007_000);
      h.tick();
      expect(h.world.castRequest).toBe(held);
      now.mockReturnValue(1_008_500);
      h.tick();
      expect(h.target()).toBe(h.first);
      expect(h.world.castRequest).not.toBe(held);
    } finally { now.mockRestore(); h.stop(); }
  });

  const attackSkills = SKILL_DEFINITIONS.map(({ num }) => skillDefinition(num))
    .filter(def => def !== undefined)
    .filter(def => ['DirectHit', 'AreaSkillAutomaticHits', 'AreaSkillExplicitTarget'].includes(def.type)
      && (def.damage > 0 || def.damageType !== 'None'));
  it.each(attackSkills)('re-aims $name ($num) at the nearest monster before casting', def => {
    const h = hunt(def.num);
    try {
      h.tick();
      expect(h.target()).toBe(h.first);
      h.first.transform.pos.x = 12;
      const third = { ...h.other, netId: 13, transform: { pos: { x: 13, z: 10 } } };
      h.entities.push(third, h.other);
      h.tick();
      expect(h.target()).toBe(h.other);
    } finally { h.stop(); }
  });

  it.each([214, 458, 462])('re-aims a queued recovery Drain Life (%i) at a nearer monster', skill => {
    const h = hunt(skill, { skills: [0, 0, 0], useDrainLife: true, healThreshold: 100 });
    try {
      h.first.transform.pos.x = 18;
      h.tick();
      expect(h.target()).toBe(h.first);
      h.entities.push(h.other);
      h.tick();
      expect(h.target()).toBe(h.other);
      expect(HeroSkills.currentSkill).toBe(skill);
    } finally { h.stop(); }
  });

  it.each([1, 2] as const)('re-aims an attack from conditional slot %i', index => {
    const config = defaultMuHelperConfig();
    config.skills[index] = 61;
    config.skillConditions[index].onCondition = true;
    config.skillConditions[index].minMobs = 2;
    const h = hunt(61, { skills: config.skills, skillConditions: config.skillConditions });
    try {
      h.other.transform.pos.x = 14;
      h.entities.push(h.other);
      h.tick();
      expect(h.target()).toBe(h.first);
      h.first.transform.pos.x = 15;
      h.tick();
      expect(h.target()).toBe(h.other);
      expect(HeroSkills.currentSkill).toBe(61);
    } finally { h.stop(); }
  });

  it('keeps the same queued combo skill when replacing its target', () => {
    const h = hunt(19, { skills: [19, 41, 43], useCombo: true });
    HeroSkills.setSkillList([19, 41, 43].map((number, index) => ({ number, index, level: 0 })));
    try {
      h.tick();
      h.first.transform.pos.x = 16;
      h.entities.push(h.other);
      h.tick();
      expect(h.target()).toBe(h.other);
      expect(HeroSkills.currentSkill).toBe(19);
      h.world.castRequest = null;
      h.tick();
      expect(HeroSkills.currentSkill).toBe(41);
    } finally { h.stop(); }
  });

  it('cancels an abandoned hunt cast, allows re-entry and preserves a manual cast', () => {
    const h = hunt(263);
    try {
      h.tick();
      h.first.transform.pos.x = 20;
      h.tick();
      expect(h.world.castRequest).toBeNull();
      h.first.transform.pos.x = 11;
      h.tick();
      expect(h.target()).toBe(h.first);
      const manual = { target: h.world.castRequest?.target ?? null, point: { x: 11, y: 10 } };
      h.world.castRequest = manual;
      h.first.dying = true;
      h.entities.push(h.other);
      h.tick();
      expect(h.world.castRequest).toBe(manual);
      h.world.castRequest = null;
      h.tick();
      expect(h.target()).toBe(h.other);
    } finally { h.stop(); }
  });

  it.each([
    { skill: 263, name: 'Dark Side', codes: [RageAttackRangeRequestPacket.Code, RageAttackRequestPacket.Code] },
    { skill: 61, name: 'Fire Burst', codes: [TargetedSkillPacket.Code] },
    { skill: 78, name: 'Fire Scream', codes: [AreaSkillPacket.Code] },
  ])('sends $name to the replacement without a player click', async ({ skill, codes }) => {
    const { SkillCastSystem } = await import('../../ecs/systems/skillCastSystem');
    const { skills } = await import('../skills');
    const { Session } = await import('../session');
    const { combat } = await import('@/controllers/combat');
    const h = hunt(skill);
    Object.assign(h.hero, {
      pathfinding: { path: null }, playerMoveTo: { point: { x: 0, y: 0 } },
      transform: { pos: { x: 10, z: 10 }, rot: { y: 0 } }, playerAnimation: {},
      attributeSystem: { isAboveZero: () => false, getValue: () => 0 },
    });
    const sent: number[][] = [];
    const canUse = vi.spyOn(skills, 'canUse').mockReturnValue(true);
    const send = vi.spyOn(Session, 'sendToGS').mockImplementation(buffer => {
      const code = buffer.getUint8(2);
      if (code === RageAttackRangeRequestPacket.Code) sent.push([code, new RageAttackRangeRequestPacket(buffer).TargetId]);
      if (code === RageAttackRequestPacket.Code) sent.push([code, new RageAttackRequestPacket(buffer).TargetId]);
      if (code === TargetedSkillPacket.Code) sent.push([code, new TargetedSkillPacket(buffer).TargetId]);
      if (code === AreaSkillPacket.Code) sent.push([code, new AreaSkillPacket(buffer).ExtraTargetId]);
    });
    try {
      const cast = SkillCastSystem(h.world);
      h.first.transform.pos.x = 18;
      h.tick();
      cast.update?.(0.04);
      expect(h.world.castApproach?.x).toBe(18);
      expect(sent).toHaveLength(0);
      h.entities.push(h.other);
      h.tick();
      cast.update?.(0.04);
      expect(sent).toEqual(codes.map(code => [code, h.other.netId]));
    } finally {
      send.mockRestore();
      canUse.mockRestore();
      combat.reset();
      h.stop();
    }
  });

  it('tries another approach when the nearest monster stays unreachable', () => {
    const h = hunt(263);
    try {
      h.first.transform.pos.x = 16;
      h.other.transform.pos.x = 18;
      h.entities.push(h.other);
      h.tick();
      expect(h.target()).toBe(h.first);
      for (let i = 0; i < 14 && h.target()?.netId === h.first.netId; i++) h.tick();
      expect(h.target()).toBe(h.other);
      h.first.transform.pos.x = 12;
      h.tick();
      expect(h.target()).toBe(h.first);
    } finally { h.stop(); }
  });

  it('strikes a monster that hits the hero from where he stands when the walk gets no closer', () => {
    const h = hunt(263);
    try {
      h.first.transform.pos.x = 16;
      h.tick();
      const approach = h.world.castRequest;
      expect(approach).toMatchObject({ target: h.first });
      expect(approach?.forced).toBeUndefined();
      // Its swings name the hero, but the client still draws it 6 tiles away and the approach walk,
      // still queued, gets no closer: the queued walk gives way to a cast from where the hero stands.
      for (let i = 0; i < 6; i++) {
        markHeroAttacker(h.first as unknown as Entity);
        h.tick();
      }
      expect(h.world.castRequest).not.toBe(approach);
      expect(h.world.castRequest).toMatchObject({ target: h.first, forced: true });
      // Once it stops hitting, it is skipped like any monster the hero can't get to.
      resetHeroAttackers();
      h.world.castRequest = null;
      h.tick();
      expect(h.world.castRequest).toBeNull();
    } finally { resetHeroAttackers(); h.stop(); }
  });

  it('drops a cast of its own that does not go out, instead of waiting on it forever', () => {
    const h = hunt(263);
    try {
      h.tick();
      const stuck = h.world.castRequest;
      expect(stuck).toMatchObject({ target: h.first });
      // The monster stands in reach, but nothing ever takes the cast: two seconds later it is let go.
      for (let i = 0; i < 9 && h.world.castRequest === stuck; i++) h.tick();
      expect(h.world.castRequest).not.toBe(stuck);
      // A monster hitting the hero is struck from where he stands.
      markHeroAttacker(h.first as unknown as Entity);
      const again = h.world.castRequest;
      for (let i = 0; i < 9 && h.world.castRequest === again; i++) {
        markHeroAttacker(h.first as unknown as Entity);
        h.tick();
      }
      expect(h.world.castRequest).toMatchObject({ target: h.first, forced: true });
    } finally { resetHeroAttackers(); h.stop(); }
  });

  it('gives up a buff of its own that never goes out, and goes back to hunting', () => {
    const h = hunt(263, { buffs: [28, 0, 0] });
    try {
      HeroSkills.setSkillList([{ number: 263, index: 0, level: 0 }, { number: 28, index: 1, level: 0 }]);
      h.tick();
      expect(h.world.castRequest).toMatchObject({ target: h.hero });
      const buffCast = h.world.castRequest;
      for (let i = 0; i < 9 && h.world.castRequest === buffCast; i++) h.tick();
      h.tick();
      expect(h.world.castRequest).toMatchObject({ target: h.first });
    } finally { h.stop(); }
  });

  it('checks a buff by skill number, as BuffTarget does (MuHelper.cpp:490)', () => {
    // Attack Increase Strengthener shows as Greater Damage (eBuff_Attack, 1).
    expect(buffTick(420, [1])).toBe(false);
    expect(buffTick(420, [])).toBe(true);
    // Swell Life Proficiency shows as eBuff_Life (8).
    expect(buffTick(360, [8])).toBe(false);
  });

  it.each([16, 27, 28, 217])('casts the selected support skill %i on a nearby remote party member', async number => {
    const { Social } = await import('../social/social');
    const [member] = [{ name: 'Ally', mapId: 0 }] as typeof Social.partyMembers;
    on.module = true;
    on.state.config = { ...defaultMuHelperConfig(), supportParty: true, buffs: [number, 0, 0] };
    HeroSkills.setSkillList([{ index: 0, number, level: 0 }]);
    const position = { pos: { x: 10, z: 10 } };
    const hero = { transform: position, buffs: new Set<number>() };
    const ally = { transform: position, objectNameInWorld: 'Ally  ', netId: 22, playerAnimation: {}, buffs: new Set<number>() };
    const world = { playerEntity: hero, mapIndex: 0, castRequest: null,
      netObjsQuery: { entities: [ally] }, playersQuery: { entities: [] } } as unknown as World;
    Social.setPartyMembers([member]);
    try {
      on.helper.active = true;
      updateMuHelperLoop(world, 0.3);
      expect(world.castRequest?.target).toBe(ally);
    } finally {
      Social.setPartyMembers([]);
      on.helper.active = false;
      updateMuHelperLoop(world, 0.3);
    }
  });

  it('keeps Infinity Arrow on its caster while rotating through the party', async () => {
    const { Social } = await import('../social/social');
    const ally = { name: 'Ally', mapId: 0 } as typeof Social.partyMembers[number];
    Social.setPartyMembers([ally]);
    const config = defaultMuHelperConfig();
    on.module = true;
    on.state.config = { ...config, supportParty: true, buffCastInterval: 0, buffs: [77, 0, 0] };
    HeroSkills.setSkillList([{ index: 0, number: 77, level: 0 }]);
    const pos = { pos: { x: 10, z: 10 } };
    const hero = { transform: pos, buffs: new Set([6]) };
    const remote = { transform: pos, playerAnimation: {}, objectNameInWorld: ally.name };
    const world = { playerEntity: hero, mapIndex: 0, castRequest: null,
      netObjsQuery: { entities: [remote] }, playersQuery: { entities: [] } } as unknown as World;
    try {
      on.helper.active = true;
      for (let tick = 0; tick < 45; tick++) updateMuHelperLoop(world, 0.25);
      expect(world.castRequest).toBeNull();
    } finally {
      Social.setPartyMembers([]);
      on.helper.active = false;
      updateMuHelperLoop(world, 0.25);
    }
  });

  it('never casts a skill BuffTarget does not list', () => {
    expect(buffTick(424, [])).toBe(false);
  });

  it('casts the Attack Increase Mastery, which the original list misses (MekkaMU)', () => {
    expect(buffTick(422, [])).toBe(true);
  });

  /** One helper tick with a drop next to the hero: what it sends the hero to pick up. */
  function pickupTick(pickupAsked: boolean, dx = 1, obtainRange = 8): unknown {
    on.module = true;
    on.state.config = { ...defaultMuHelperConfig(), pickAllItems: true, obtainRange };
    const drop = {
      netId: 5,
      worldIndex: 0,
      transform: { pos: { x: 10 + dx, z: 10 } },
      droppedItem: { isMoney: false, group: 14, num: 0, pickupAsked },
    };
    const world = {
      playerEntity: { transform: { pos: { x: 10, z: 10 } }, attributeSystem: { isAboveZero: () => false } },
      mapIndex: 0,
      castRequest: null,
      pickupTarget: null,
      netObjsQuery: { entities: [drop] },
      playersQuery: { entities: [] },
    } as unknown as World;
    on.helper.active = true;
    updateMuHelperLoop(world, 0.3);
    const target = world.pickupTarget === (drop as unknown) ? 'drop' : world.pickupTarget;
    on.helper.active = false;
    updateMuHelperLoop(world, 0.3);
    return target;
  }

  it('asks for a drop once: after its pickup request it is left alone (DeleteItem, MuHelper.cpp:1252)', () => {
    expect(pickupTick(false)).toBe('drop');
    expect(pickupTick(true)).toBeNull();
  });

  it('only goes for drops inside the obtaining radius', () => {
    expect(pickupTick(false, 3, 3)).toBe('drop');
    expect(pickupTick(false, 4, 3)).toBeNull();
  });

  /** Whether one tick goes for a lucky or plain Guardian Shield listed as `entry`, filters on or off. */
  function extraItemTick(entry: string, luck: boolean, filters: boolean, selected = true,
    config: Partial<MuHelperConfig> = {}, item: Partial<Item> = {}, display = item): boolean {
    GameOptions.helperItemFilters = filters;
    on.module = true;
    on.state.config = { ...defaultMuHelperConfig(), pickSelectedItems: selected, pickExtraItems: true, extraItems: [entry], ...config };
    const drop = {
      worldIndex: 0,
      transform: { pos: { x: 11, z: 10 } },
      droppedItem: { isMoney: false, group: display.group ?? 6, num: display.num ?? 4, item: { group: 6, num: 4, luck, ...item } },
    };
    const world = {
      playerEntity: { transform: { pos: { x: 10, z: 10 } }, attributeSystem: { isAboveZero: () => false } },
      mapIndex: 0,
      castRequest: null,
      pickupTarget: null,
      netObjsQuery: { entities: [drop] },
      playersQuery: { entities: [] },
    } as unknown as World;
    on.helper.active = true;
    updateMuHelperLoop(world, 0.3);
    const picked = world.pickupTarget === (drop as unknown);
    on.helper.active = false;
    updateMuHelperLoop(world, 0.3);
    GameOptions.helperItemFilters = false;
    return picked;
  }

  it('collects the named event-box variant in English and Portuguese with either filter mode', () => {
    for (const advanced of [true, false]) {
      const picked = (entry: string, lvl: number) => extraItemTick(entry, false, advanced, true,
        { requireLuck: true, requireOption: true }, { group: 14, num: 11, lvl });
      expect(picked('Heart', 3)).toBe(true);
      expect(picked('Hear of Love', 3)).toBe(true);
      expect(picked('Coração', 3)).toBe(true);
      expect(picked('Medal', 5)).toBe(true);
      expect(picked('Medalha', 6)).toBe(true);
      expect(picked('Medal', 3)).toBe(false);
      expect(picked('Heart', 0)).toBe(false);
    }
  });

  it('requires the checked bonuses only on selected equipment', () => {
    const both = { requireLuck: true, requireOption: true };
    for (const optionLevel of [1, 2, 3]) {
      expect(extraItemTick('Guardian', true, false, true, both, { optionLevel })).toBe(true);
      expect(extraItemTick('Guardian', false, false, true, both, { optionLevel })).toBe(false);
    }
    expect(extraItemTick('Guardian', true, false, true, both)).toBe(false);
    expect(extraItemTick('Guardian', true, false, true, { requireLuck: true })).toBe(true);
    expect(extraItemTick('Guardian', false, false, true, { requireOption: true }, { optionLevel: 1 })).toBe(true);
    expect(extraItemTick('Kundun', false, false, true, both, { group: 14, num: 29 })).toBe(true);
    // The event quest weapon borrows a sword model on the ground, but its filter uses its real identity.
    expect(extraItemTick('Archangel', false, false, true, both, { group: 13, num: 19 }, { group: 0, num: 19 })).toBe(true);
    expect(extraItemTick('Kundun', false, false, false, both, { group: 14, num: 29 })).toBe(false);
  });

  it.skipIf(!existsSync('Data/Local/ItemAddOption.bmd'))('collects an unmodified 380 sword using the Guardian recipe table', async () => {
    const { loadItemOptionTables } = await import('@/controllers/assets/mu');
    loadItemOptionTables(new Uint8Array(), new Uint8Array(), new Uint8Array(readFileSync('Data/Local/ItemAddOption.bmd')));
    const config = { pickLevel380: true, pickExtraItems: false };
    const sword = { group: 0, num: 22 };
    expect(extraItemTick('', false, false, true, config, sword)).toBe(true);
    expect(extraItemTick('', false, false, true, config, { group: 0, num: 0 })).toBe(false);
    expect(extraItemTick('', false, false, true, { ...config, requireLuck: true }, sword)).toBe(false);
  });

  it('uses socket count only for the socket category', () => {
    const config = { minimumSockets: 3, pickExtraItems: false };
    expect(extraItemTick('', false, false, true, config, { socketCount: 2 })).toBe(false);
    expect(extraItemTick('', false, false, true, config, { socketCount: 3 })).toBe(true);
    expect(extraItemTick('', false, false, true, { ...config, pickAncient: true }, { isAncient: true })).toBe(true);
  });

  it('matches extra items by name only, as the original, until the player turns the filters on', () => {
    expect(extraItemTick('Guardian', false, false, false)).toBe(false);
    expect(extraItemTick('Guardian', false, false)).toBe(true);
    expect(extraItemTick('Guardian Shield +Luck', true, false)).toBe(false);
    expect(extraItemTick('Guardian Shield +Luck', true, true)).toBe(true);
    expect(extraItemTick('Guardian Shield +Luck', false, true)).toBe(false);
    expect(extraItemTick('Escudo Guardião +Luck', true, true)).toBe(true);
    expect(extraItemTick('Escudo Guardião', false, false)).toBe(true);
  });
});
