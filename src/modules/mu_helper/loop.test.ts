import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import type { MuHelperConfig } from './config';
import type { Item } from '../../ecs/world';
import type { World } from '../../ecs/world';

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
    expect(buffTick(422, [])).toBe(false);
  });

  /** One helper tick with a drop next to the hero: what it sends the hero to pick up. */
  function pickupTick(pickupAsked: boolean): unknown {
    on.module = true;
    on.state.config = { ...defaultMuHelperConfig(), pickAllItems: true };
    const drop = {
      netId: 5,
      worldIndex: 0,
      transform: { pos: { x: 11, z: 10 } },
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
