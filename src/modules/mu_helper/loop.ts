import { itemOptionTables, localisedItemName } from '@/controllers/assets/mu';
import { Merchant } from '../npc_shop';
import { findHotkeyItem, UNBOUND_HOTKEY } from '../inventory/itemHotkeys';
import { Bag } from '../inventory';
import { Pets } from '../pets';
import { HeroSkills } from '../skills';
import { skillCastRange } from '../skills/skillCasting';
import { skillDefinition } from '@versions/shared/skills/skillsDatabase';
import { attackRange } from '@/controllers/combat/weaponRange';
import { Hero } from '../hero';
import { Social } from '../social/social';
import { moduleOn } from '../module';
import { calcMaxDurability, isJewel, itemDef, itemLevelLook, itemLevelName } from '@/controllers/item_rules';
import { InventoryConstants } from '@/core/inventoryConstants';
import { PetCommandModeEnum } from '@versions/shared/packets/ClientToServerPackets';
import { isAttackableEntity } from '../../ecs/systems/attackSystem';
import { heroAttackedAt } from '../combat/heroAttackers';
import type { Entity, World } from '../../ecs/world';
import { ensureMuHelperWatching, MuHelperState, MuHelper } from './state';
import type { MuHelperConfig } from './config';
import { matchesFilteredItem } from './itemFilters';
import { lineOf } from '@/i18n/registry';
import { GameOptions } from '@/controllers/settings';

/**
 * The MU Helper automation loop, ported from `CMuHelper` (MuHelper.cpp). It
 * drives only the seams the player's own clicks use: `world.castRequest`,
 * `world.pickupTarget`, `hero.playerMoveTo` and the store commands. It never
 * builds packets of its own, so controllers/combat/pickup behavior stays byte-identical
 * to manual play. Active only while `MuHelper.active` - the
 * server-driven status that `MuHelperStatusUpdate` pauses when the zen runs
 * out; inactive, the whole body is a single boolean check.
 */

/** `SetTimer(…, 250 ms, TimerProc)` (Winmain.cpp:1282). */
const TICK_SECONDS = 0.25;
/** `m_iLoopCounter++ == 4`: every 5th tick (1.25 s, as in the original) advances the seconds counters. */
const TICKS_PER_SECOND = 5;
const MAX_ACTIONABLE_DISTANCE = 10;
/** `DEFAULT_DURABILITY_THRESHOLD` (MuHelper.cpp:21). */
const REPAIR_THRESHOLD = 50;
const REPAIR_INTERVAL_SECONDS = 10;
/** Seconds between stop requests while standing in a safe zone. */
const STOP_REQUEST_INTERVAL = 3;
/** Seconds between re-issued regroup walks. */
const MOVE_REISSUE_SECONDS = 1;

const HEAL_SKILL = 26; // Heal (Elf)
const DRAIN_LIFE_SKILLS = [462, 458, 214]; // Mastery, Strengthener, base

/**
 * `CMuHelper::BuffTarget`'s switch (MuHelper.cpp:490-569), by skill number: the `eBuffState` that
 * shows the buff is up (entities carry the effect ids in `buffs`), whether the timer recast
 * overrides it, and whether it goes at the member or at the caster. Any other skill is no buff.
 * Ours (MekkaMU): the Attack Increase Mastery (422) and the Berserker Proficiency (470), which the switch misses.
 */
const BUFF_RULES: Readonly<Record<number, readonly [effect: number, timed: boolean, targeted: boolean]>> = {
  28: [1, true, true], 420: [1, true, true], 422: [1, true, true], // Greater Damage
  27: [2, true, true], 417: [2, true, true], 423: [2, true, true], // Greater Defense
  77: [6, false, false], 441: [6, false, false], // Infinity Arrow
  16: [4, true, true], 403: [4, true, true], 404: [4, true, true], // Soul Barrier
  48: [8, true, false], 356: [8, true, false], 360: [8, true, false], // Swell Life
  233: [82, false, false], 380: [82, false, false], 383: [82, false, false], // Expansion of Wizardry
  64: [5, false, false], 511: [5, false, false], 515: [5, false, false], 517: [5, false, false], // Critical Damage
  218: [81, false, false], 469: [81, false, false], 470: [81, false, false], // Berserker
  217: [71, false, true], // Damage Reflection
  266: [129, true, false], // the Rage Fighter's party buffs
  267: [130, true, false], 573: [130, true, false],
  268: [131, true, false], 569: [131, true, false], 572: [131, true, false],
};

/** Swell Life and its master rows wait out the combo's third blow (`m_iComboState == 2`). */
const PARTY_AREA_BUFFS = new Set([48, 356, 360, 64, 511, 515, 517, 267, 573, 268, 569, 572]);
const SWELL_LIFE = new Set([48, 356, 360]);

type Hunter = NonNullable<World['playerEntity']>;

interface Point {
  x: number;
  y: number;
}

let wasActive = false;
let tickAccum = 0;
let loopCounter = 0;
let secondsElapsed = 0;
let secondsAway = 0;
let originalPos: Point = { x: 0, y: 0 };
let originMap = -1;
let lastHeroTile: Point | null = null;
let buffIndex = 0;
let buffPartyIndex = 0;
let healPartyIndex = 0;
let comboState = 0;
let currentTarget: Entity | null = null;
let huntCast: World['castRequest'] = null;
let approachDistance = Infinity;
let stalledTicks = 0;
// Allow a detour, then briefly skip a blocked approach (CMuHelper::ForgetTarget).
const STALLED_TICKS = 3 / TICK_SECONDS;
const TARGET_RETRY_MS = 2000;
/**
 * MekkaMU: a monster that swung at the hero this recently stands within its own attack range of the
 * hero's server position. When the client draws it out of reach and walking does not bring it closer,
 * the two positions have drifted apart (the server tolerates up to 5 tiles without a correction), so
 * the helper strikes it from where the hero stands and lets the server judge the range, instead of
 * skipping every monster of the pack and standing there taking hits.
 */
const ATTACKER_MEMORY_MS = 2500;
const ATTACKER_STALLED_TICKS = 1 / TICK_SECONDS;
let strikeInPlace: Entity | null = null;
/**
 * MekkaMU: the helper never waits forever on its own request. A cast or a pickup that is still
 * pending this long, with the hero on the same tile, is not going out (an approach that cannot
 * close, a cast the client keeps holding), so it is dropped and the loop moves on. Before this,
 * only a right click (which replaces the request) or switching the helper off and on freed it.
 */
const STUCK_TICKS = 2 / TICK_SECONDS;
/**
 * MekkaMU: the helper's last resort. With monsters in its hunting range and no damage dealt for this
 * long, some request or target of its own is held where none of the checks above sees it (players saw
 * it in the Arena: standing in a pack, taking hits, until they switched the helper off and on). It then
 * does what that switch does: it lets go of everything and starts over, keeping its regroup position.
 */
const IDLE_RESTART_MS = 8000;
let idleSince = 0;
let helperCast: World['castRequest'] = null;
let helperCastSkill = 0;
/** A buff or a heal that did not go out waits this long before the helper tries it again. */
const SKILL_RETRY_MS = 10000;
let skillRetryAfter = new Map<number, number>();
let watchedRequest: object | null = null;
let watchedTile: Point | null = null;
let watchedTicks = 0;
let retryAfter = new WeakMap<Entity, number>();
let petActivated = false;
let timerBuffOngoing = false;
let lastTimerBuffSecond = -1;
let repairCooldown = 0;
let stopRequestCooldown = 0;
let moveReissueCooldown = 0;

function resetRuntime(): void {
  lastHeroTile = null;
  tickAccum = 0;
  loopCounter = 0;
  secondsElapsed = 0;
  secondsAway = 0;
  buffIndex = 0;
  buffPartyIndex = 0;
  healPartyIndex = 0;
  comboState = 0;
  currentTarget = null;
  huntCast = null;
  approachDistance = Infinity;
  stalledTicks = 0;
  strikeInPlace = null;
  helperCast = null;
  helperCastSkill = 0;
  skillRetryAfter = new Map();
  watchedRequest = null;
  watchedTile = null;
  watchedTicks = 0;
  retryAfter = new WeakMap();
  petActivated = false;
  timerBuffOngoing = false;
  lastTimerBuffSecond = -1;
  repairCooldown = 0;
  stopRequestCooldown = 0;
  moveReissueCooldown = 0;
  idleSince = 0;
}

/**
 * A move of more than this many tiles between two frames is a warp, not a
 * stride: the hero walks a few tiles per second.
 */
const TELEPORT_TILES = 3;

/** `ComputeDistanceByRange`: the diagonal of a range x range square. */
function distanceByRange(range: number): number {
  return Math.ceil(Math.sqrt(range * range * 2));
}

function tileDistance(a: Point, b: Point): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.ceil(Math.sqrt(dx * dx + dy * dy));
}

function heroTile(hero: Entity): Point {
  const pos = hero.transform!.pos;
  return { x: ~~pos.x, y: ~~pos.z };
}

function entityTile(e: Entity): Point {
  const pos = e.transform!.pos;
  return { x: ~~pos.x, y: ~~pos.z };
}

function isHeroAttacker(mob: Entity, now: number): boolean {
  return now - (heroAttackedAt(mob) ?? -Infinity) <= ATTACKER_MEMORY_MS;
}

function isLearned(num: number): boolean {
  return num > 0 && HeroSkills.skills.some(s => s.number === num);
}

/** `(life * 100 + max - 1) / max` - the original's ceiling percent. */
function heroHpPercent(): number {
  const { currentHP, maxHP } = Hero;
  if (maxHP <= 0 || currentHP <= 0) return 100;
  return Math.trunc((currentHP * 100 + maxHP - 1) / maxHP);
}

/**
 * Issue a cast through the same seam a right-click uses. Returns busy. `forced` is the Ctrl cast:
 * it goes out from where the hero stands instead of walking him into the skill's reach first.
 */
function castSkill(world: World, num: number, target: Entity, forced = false): boolean {
  if (world.castRequest) {
    if (world.castRequest !== huntCast || !world.playerEntity) return true;
    // A queued approach may yield to healing or buffing before it gets into reach.
    releaseHuntTarget(world, world.playerEntity);
  }
  if ((skillRetryAfter.get(num) ?? 0) > performance.now()) return false;
  if (HeroSkills.currentSkill !== num) HeroSkills.selectSkill(num);
  if (HeroSkills.currentSkill !== num) return false;
  const pos = target.transform!.pos;
  world.castRequest = { target, point: { x: pos.x, y: pos.z }, ...(forced && { forced }) };
  helperCast = world.castRequest;
  helperCastSkill = num;
  return true;
}

function walkTo(hero: Entity, point: Point): void {
  const moveTo = hero.playerMoveTo!;
  moveTo.point.x = point.x;
  moveTo.point.y = point.y;
  moveTo.handled = false;
  moveTo.sendToServer = true;
}

function findPartyEntity(world: World, name: string): Entity | null {
  if (name === Hero.name) return world.playerEntity ?? null;
  for (const e of world.netObjsQuery.entities) {
    if (e.playerAnimation && e.objectNameInWorld?.trimEnd() === name.trimEnd() && !e.dying) return e;
  }
  return null;
}

/** `CMuHelper::ActivatePet` - the Dark Raven command, once per activation. */
function activatePet(config: MuHelperConfig): void {
  if (!config.useDarkRaven || petActivated) return;
  const mode =
    config.darkRavenMode === 1
      ? PetCommandModeEnum.AttackRandom
      : config.darkRavenMode === 2
        ? PetCommandModeEnum.AttackWithOwner
        : PetCommandModeEnum.Normal;
  Pets.sendPetCommand(mode);
  petActivated = true;
}

/**
 * `CMuHelper::BuffTarget`: cast when the effect is missing, or when the timer recast is on for a
 * buff that honours it. Returns busy when a cast went out.
 */
function buffTarget(world: World, target: Entity, num: number): boolean {
  const rule = BUFF_RULES[num];
  if (!rule || !isLearned(num)) return false;
  if (SWELL_LIFE.has(num) && comboState === 2) return false;

  const [effect, timed, targeted] = rule;
  const recipient = targeted ? target : (world.playerEntity ?? target);
  const effectTarget = PARTY_AREA_BUFFS.has(num) ? target : recipient;
  const active = effectTarget === world.playerEntity
    ? HeroSkills.buffs.includes(effect) || effectTarget.buffs?.has(effect)
    : effectTarget.buffs?.has(effect);
  if (active && !(timed && timerBuffOngoing)) return false;
  return castSkill(world, num, recipient);
}

/** `CMuHelper::Buff` - rotate the three slots over self or the party. */
function buff(world: World, hero: Entity, config: MuHelperConfig): boolean {
  if (!config.buffs.some(n => n > 0)) return true;

  const partyMode = config.supportParty && Social.partyMembers.length > 0;
  const duration = partyMode ? config.buffDurationParty : config.buffDuration;
  if (
    !duration &&
    config.buffCastInterval > 0 &&
    secondsElapsed > 0 &&
    secondsElapsed % config.buffCastInterval === 0 &&
    lastTimerBuffSecond !== secondsElapsed
  ) {
    timerBuffOngoing = true;
    lastTimerBuffSecond = secondsElapsed;
  }

  const skillNum = config.buffs[buffIndex];
  let busy = false;

  if (partyMode) {
    const members = Social.partyMembers;
    const member = members[buffPartyIndex % members.length];
    const target = member ? findPartyEntity(world, member.name) : null;
    if (
      target &&
      member.mapId === world.mapIndex &&
      tileDistance(heroTile(hero), entityTile(target)) <= MAX_ACTIONABLE_DISTANCE
    ) {
      busy = skillNum > 0 && buffTarget(world, target, skillNum);
    }
    buffPartyIndex = (buffPartyIndex + 1) % members.length;
    if (buffPartyIndex === 0) {
      buffIndex = (buffIndex + 1) % config.buffs.length;
      if (buffIndex === 0) timerBuffOngoing = false;
    }
  } else {
    busy = skillNum > 0 && buffTarget(world, hero, skillNum);
    buffIndex = (buffIndex + 1) % config.buffs.length;
    if (buffIndex === 0) timerBuffOngoing = false;
  }

  return !busy;
}

/** `FindHealingItemIndex`: the first HP or complex potion in the bag. */
function findHealingPotionSlot(): number {
  const items = Hero.items;
  for (let slot = InventoryConstants.EquippableSlotsCount; slot < items.length; slot++) {
    const item = items[slot];
    if (!item || item.group !== 14) continue;
    if (item.num <= 3 || (item.num >= 38 && item.num <= 40)) return slot;
  }
  return -1;
}

/**
 * A monster the helper hunts. `CMuHelper` skips summoned monsters: its own summon walks beside the hero and was always
 * the nearest target, so the helper swung at it, and another player's summon (an elf's in the Arena) held the helper
 * the same way, with the server refusing the hits, until it stopped attacking.
 */
function isHuntable(world: World, e: Entity): boolean {
  return e.summonedBy === undefined && isAttackableEntity(world, e);
}

function countTargetsNearby(world: World, hero: Entity, maxDistance: number): number {
  const from = heroTile(hero);
  let count = 0;
  for (const e of world.netObjsQuery.entities) {
    if (!isHuntable(world, e)) continue;
    if (tileDistance(from, entityTile(e)) <= maxDistance) count++;
  }
  return count;
}

/** `CMuHelper::RecoverHealth`: heal, drain life, then the potion. */
function recoverHealth(world: World, hero: Hunter, config: MuHelperConfig): boolean {
  const hpPercent = heroHpPercent();

  if (config.autoHeal && isLearned(HEAL_SKILL)) {
    if (config.autoHealParty && Social.partyMembers.length > 0) {
      const members = Social.partyMembers;
      const member = members[healPartyIndex % members.length];
      healPartyIndex = (healPartyIndex + 1) % members.length;
      if (member) {
        if (member.name === Hero.name) {
          if (hpPercent <= config.healThreshold && castSkill(world, HEAL_SKILL, hero)) {
            return false;
          }
        } else if (
          member.mapId === world.mapIndex &&
          member.healthStep >= 0 &&
          member.healthStep * 10 <= config.healPartyThreshold
        ) {
          const target = findPartyEntity(world, member.name);
          if (
            target &&
            tileDistance(heroTile(hero), entityTile(target)) <= MAX_ACTIONABLE_DISTANCE &&
            castSkill(world, HEAL_SKILL, target)
          ) {
            return false;
          }
        }
      }
    } else if (hpPercent <= config.healThreshold && castSkill(world, HEAL_SKILL, hero)) {
      return false;
    }
  }

  if (config.useDrainLife && hpPercent <= config.healThreshold) {
    const drain = DRAIN_LIFE_SKILLS.find(isLearned);
    if (drain && attack(world, hero, config, drain)) return false;
  }

  if (config.useHealPotion && hpPercent <= config.potionThreshold) {
    const slot = findHealingPotionSlot();
    if (slot >= 0) {
      Bag.consumeItemRequest(slot);
      return false;
    }
  }

  if (config.useManaPotion && Hero.maxMP > 0 && Hero.currentMP <= Hero.maxMP * config.manaThreshold / 100) {
    const slot = findHotkeyItem(Hero.items, 1, UNBOUND_HOTKEY);
    if (slot >= 0) {
      Bag.consumeItemRequest(slot);
      return false;
    }
  }

  return true;
}

/** `CMuHelper::ShouldObtainItem` - the pickup filters. */
function shouldObtain(config: MuHelperConfig, e: Entity): boolean {
  if (config.pickAllItems) return true;
  if (!config.pickSelectedItems) return false;
  const drop = e.droppedItem!;
  if (config.pickZen && drop.isMoney) return true;
  if (drop.isMoney) return false;

  // Event drops can display another item's model; match the item that will enter the bag.
  const { group, num } = drop.item ?? drop;
  const def = itemDef(group, num);
  if (config.pickJewel && def && isJewel(def)) return true;
  if (def && def.slot >= 0 && def.slot <= InventoryConstants.LastEquippableItemSlotIndex) {
    if (config.requireLuck && !drop.item?.luck) return false;
    if (config.requireOption && (drop.item?.optionLevel ?? 0) <= 0) return false;
    if (config.pickLevel380 && def.group < 12) {
      // The Guardian table lists the options the Chaos Goblin can add, even on an unmodified drop.
      const options = itemOptionTables()?.addOptions[def.group * 512 + def.index];
      if (options?.some(([type]) => type >= 1 && type <= 8)) return true;
    }
  }
  if (config.pickAncient && drop.item?.isAncient) return true;
  if (config.pickExcellent && drop.item?.isExcellent) return true;

  if (config.minimumSockets > 0 && (drop.item?.socketCount ?? 0) >= config.minimumSockets) return true;

  if (!config.pickExtraItems || !def) return false;
  const translated = localisedItemName(group, num);
  const level = drop.item?.lvl;
  const match = (name: string | undefined) => !!name && matchesFilteredItem(config.extraItems, name, drop.item,
    config.advancedItemFilters ?? GameOptions.helperItemFilters);
  if (match(itemLevelName(group, num, level, translated || def.name))) return true;

  // A medal, a heart and a Kundun box share the same item table row. Use the variant's names.
  const variant = itemLevelLook(group, num, level);
  if (variant?.nameKey) {
    const suffix = variant.shownLevel ? ` +${variant.shownLevel}` : '';
    return ['en', 'pt'].some(lang => {
      const name = lineOf(lang, variant.nameKey!);
      return name && match(name + suffix);
    });
  }
  return match(def.name) || match(translated || undefined);
}

/** `CMuHelper::ObtainItem` via the pickup seam (`world.pickupTarget`). */
function obtainItem(world: World, hero: Entity, config: MuHelperConfig): boolean {
  if (world.pickupTarget) return false; // still walking to one

  // MekkaMU: the obtaining range is a radius in tiles. The original's `ComputeDistanceByRange` widens
  // it by the square's diagonal, which sent the hero after Zen half again as far as configured.
  const maxDistance = config.obtainRange;
  const from = heroTile(hero);
  let best: Entity | null = null;
  let bestDist = maxDistance + 1;
  for (const e of world.netObjsQuery.entities) {
    // One request per drop: the original takes it off its list once asked for (`DeleteItem`, MuHelper.cpp:1252).
    if (!e.droppedItem || e.droppedItem.pickupAsked || e.objOutOfScope) continue;
    if (e.worldIndex !== undefined && e.worldIndex !== world.mapIndex) continue;
    if (!shouldObtain(config, e)) continue;
    const dist = tileDistance(from, entityTile(e));
    if (dist < bestDist) {
      bestDist = dist;
      best = e;
    }
  }

  if (!best) return true;
  world.pickupAllowed = target => MuHelper.active && !target.droppedItem?.pickupAsked && shouldObtain(MuHelperState.config, target);
  world.pickupTarget = best;
  return false;
}

/** `CMuHelper::Regroup` - walk back after too long away from the anchor. */
function regroup(world: World, hero: Hunter, config: MuHelperConfig): boolean {
  if (!config.returnToOriginalPosition || secondsAway <= config.maxSecondsAway) {
    return true;
  }

  if (tileDistance(heroTile(hero), originalPos) > 1) {
    if (moveReissueCooldown <= 0) {
      moveReissueCooldown = MOVE_REISSUE_SECONDS;
      releaseHuntTarget(world, hero);
      walkTo(hero, originalPos);
    }
    return false;
  }

  secondsAway = 0;
  comboState = 0;
  releaseHuntTarget(world, hero);
  return true;
}

/**
 * `CMuHelper::SelectAttackSkill`: activation skill 1/2 on their timer or
 * mob-count condition, else the basic skill. The "mobs attacking" basis
 * falls back to the nearby count - OpenMU's damage packets name the victim,
 * not the attacker, so the client cannot know who is attacking it.
 */
function selectAttackSkill(world: World, hero: Entity, config: MuHelperConfig): number {
  let nearby: number | undefined;

  for (const index of [1, 2] as const) {
    const num = config.skills[index];
    if (!isLearned(num)) continue;
    const cond = config.skillConditions[index];
    const interval = config.skillIntervals[index];
    if (cond.onTimer && interval > 0 && secondsElapsed % interval === 0) {
      return num;
    }
    if (cond.onCondition) {
      nearby ??= countTargetsNearby(world, hero, distanceByRange(config.huntingRange));
      if (nearby >= cond.minMobs) return num;
    }
  }

  return isLearned(config.skills[0]) ? config.skills[0] : 0;
}

/** Choose the nearest eligible monster every hunt tick, retaining the current one on ties. */
function selectHuntTarget(world: World, hero: Hunter, huntDistance: number, skillNum: number): Entity | null {
  const pos = hero.transform.pos;
  const fromX = Math.trunc(pos.x);
  const fromY = Math.trunc(pos.z);
  const def = skillDefinition(skillNum);
  const reach = def ? skillCastRange(def.distance) : attackRange(hero.charAppearance);
  const now = performance.now();
  let nearest: Entity | null = null;
  let nearestDistance = Infinity;

  for (const mob of world.netObjsQuery.entities) {
    if (mob.worldIndex !== world.mapIndex || !isHuntable(world, mob)) continue;
    const x = Math.trunc(mob.transform.pos.x);
    const y = Math.trunc(mob.transform.pos.z);
    if ((x - fromX) ** 2 + (y - fromY) ** 2 > huntDistance ** 2) continue;
    const distance = (x - (def ? pos.x : fromX)) ** 2 + (y - (def ? pos.z : fromY)) ** 2;
    if (distance <= reach ** 2) {
      if (mob === currentTarget) {
        approachDistance = Infinity;
        stalledTicks = 0;
      }
    } else {
      const attacking = isHeroAttacker(mob, now);
      if (!attacking && (retryAfter.get(mob) ?? 0) > now) continue;
      if (mob === currentTarget && mob !== strikeInPlace) {
        if (distance < approachDistance) {
          approachDistance = distance;
          stalledTicks = 0;
        } else if (++stalledTicks >= (attacking ? ATTACKER_STALLED_TICKS : STALLED_TICKS)) {
          if (attacking) {
            strikeInPlace = mob;
          } else {
            // Out of reach and the walk gets no closer: try the next monster for a while.
            retryAfter.set(mob, now + TARGET_RETRY_MS);
            continue;
          }
        }
      } else if (mob === strikeInPlace && !attacking) {
        // It stopped hitting the hero: walk to it again, or move on if that still fails.
        strikeInPlace = null;
        retryAfter.set(mob, now + TARGET_RETRY_MS);
        continue;
      }
    }
    if (distance < nearestDistance || (distance === nearestDistance && mob === currentTarget)) {
      nearest = mob;
      nearestDistance = distance;
    }
  }
  return nearest;
}

function releaseHuntTarget(world: World, hero: Hunter): void {
  const castOwned = huntCast !== null && world.castRequest === huntCast;
  const swingOwned = currentTarget !== null && world.attackTarget === currentTarget;
  // Let a walk already sent to the server stop at the next step when its target disappears.
  const moveTo = hero.playerMoveTo;
  const approach = castOwned && world.castApproach;
  const walkingToCast = approach && moveTo
    && Math.trunc(moveTo.point.x) === approach.x && Math.trunc(moveTo.point.y) === approach.y;
  if (moveTo && (walkingToCast || swingOwned)) {
    moveTo.handled = true;
    const path = hero.pathfinding?.path;
    if (path && path.length > 1) {
      path.length = 1;
      Hero.sendWalkStop(path[0].x, path[0].y, hero.transform.rot.y);
    }
  }
  if (castOwned) {
    world.castRequest = null;
    world.castApproach = null;
  }
  if (swingOwned) world.attackTarget = null;
  currentTarget = null;
  huntCast = null;
  strikeInPlace = null;
  stalledTicks = 0;
  approachDistance = Infinity;
}

/** `CMuHelper::Attack` (+ `SimulateComboAttack`) through the cast seam. */
function attack(world: World, hero: Hunter, config: MuHelperConfig, recoverySkill?: number): boolean {
  if (world.castRequest && world.castRequest !== huntCast) return true;
  const queued = !!world.castRequest;
  const combo = recoverySkill === undefined && config.useCombo && config.skills.every(isLearned);
  // Retarget the pending skill before advancing a timer or combo to its next slot.
  let skillNum = recoverySkill ?? HeroSkills.currentSkill;
  if (!queued && recoverySkill === undefined) {
    skillNum = combo ? config.skills[comboState] : selectAttackSkill(world, hero, config);
  }
  const target = selectHuntTarget(world, hero, distanceByRange(config.huntingRange), skillNum);
  if (target !== currentTarget || (queued && skillNum !== HeroSkills.currentSkill)) {
    releaseHuntTarget(world, hero);
    currentTarget = target;
  } else if (queued && target === strikeInPlace && !huntCast?.forced) {
    // The walk toward a monster hitting the hero stalled: call it off, so the cast below goes out
    // from where the hero stands. Left queued, it walked on forever and the forced cast never went.
    releaseHuntTarget(world, hero);
    currentTarget = target;
    strikeInPlace = target;
  }
  if (!target) {
    comboState = 0;
    return false;
  }
  if (world.castRequest) return true;
  if (skillNum <= 0) {
    if (config.fallbackBasicAttack) world.attackTarget = target;
    return config.fallbackBasicAttack;
  }
  if (!castSkill(world, skillNum, target, target === strikeInPlace)) return false;
  huntCast = world.castRequest;
  if (combo && !queued) comboState = (comboState + 1) % 3;
  return true;
}

/** Drops a cast or a pickup of the helper's own that has stood still for `STUCK_TICKS`. */
function dropStalledRequest(world: World, hero: Hunter): void {
  const tile = heroTile(hero);
  const cast = world.castRequest !== null && world.castRequest === helperCast ? helperCast : null;
  const pending: object | null = cast ?? world.pickupTarget;
  if (!pending || pending !== watchedRequest || !watchedTile || tileDistance(tile, watchedTile) > 0) {
    watchedRequest = pending;
    watchedTile = tile;
    watchedTicks = 0;
    return;
  }
  if (++watchedTicks < STUCK_TICKS) return;
  watchedRequest = null;
  watchedTicks = 0;

  if (!cast) {
    // One request per drop: an item the hero cannot get to is left where it lies.
    const drop = world.pickupTarget;
    if (drop?.droppedItem) drop.droppedItem.pickupAsked = true;
    world.pickupTarget = null;
    return;
  }
  const target = cast === huntCast ? currentTarget : null;
  if (target) {
    releaseHuntTarget(world, hero);
    if (isHeroAttacker(target, performance.now())) {
      // It is hitting the hero: strike it from here and let the server judge the range.
      currentTarget = target;
      strikeInPlace = target;
    } else {
      retryAfter.set(target, performance.now() + TARGET_RETRY_MS);
    }
    return;
  }
  // A buff or a heal: hunt on and try it again later.
  skillRetryAfter.set(helperCastSkill, performance.now() + SKILL_RETRY_MS);
  world.castRequest = null;
  world.castApproach = null;
  helperCast = null;
}

/** Switches the helper off and on by itself when it hunts nothing with monsters in its range (`IDLE_RESTART_MS`). */
function restartWhenIdle(world: World, hero: Hunter, config: MuHelperConfig): void {
  const now = Date.now();
  if (countTargetsNearby(world, hero, distanceByRange(config.huntingRange)) === 0) {
    idleSince = 0;
    return;
  }
  if (idleSince === 0) {
    idleSince = now;
    return;
  }
  if (now - Math.max(idleSince, MuHelper.lastHuntDamageAt ?? 0) < IDLE_RESTART_MS) return;
  const anchor = originalPos;
  const map = originMap;
  resetRuntime();
  originalPos = anchor;
  originMap = map;
  lastHeroTile = heroTile(hero);
  world.castRequest = null;
  world.castApproach = null;
  world.attackTarget = null;
  world.pickupTarget = null;
  idleSince = now;
}

/** `CMuHelper::RepairEquipments` at the 50% durability line, throttled. */
function repairEquipment(config: MuHelperConfig): void {
  if (!config.repairItem || repairCooldown > 0) return;
  repairCooldown = REPAIR_INTERVAL_SECONDS;

  const items = Hero.items;
  for (let slot = 0; slot < InventoryConstants.EquippableSlotsCount; slot++) {
    const item = items[slot];
    if (!item || item.expiresAt || item.durability === undefined) continue;
    const def = itemDef(item.group, item.num);
    if (!def) continue;
    const max = calcMaxDurability(
      def,
      item.lvl ?? 0,
      item.isExcellent === true,
      item.isAncient === true
    );
    if (max <= 0) continue;
    const percent = Math.trunc((item.durability * 100 + max - 1) / max);
    if (percent <= REPAIR_THRESHOLD) Merchant.repairItemRequest(slot);
  }
}

/** `CMuHelper::Work` - one 250 ms tick, one action at most. */
function work(world: World, hero: Hunter, config: MuHelperConfig): void {
  activatePet(config);
  if (!buff(world, hero, config)) return;
  if (!recoverHealth(world, hero, config)) return;
  if (!obtainItem(world, hero, config)) return;
  if (!regroup(world, hero, config)) return;
  attack(world, hero, config);
  repairEquipment(config);
}

export function updateMuHelperLoop(world: World, dt: number): void {
  if (!moduleOn('mu_helper')) return;
  ensureMuHelperWatching();

  if (!MuHelper.active) {
    if (wasActive) {
      resetRuntime();
      wasActive = false;
      // Switched off: let go of the monster it was casting at or swinging at and the drop it walked to.
      world.castRequest = null;
      world.attackTarget = null;
      world.pickupTarget = null;
    }
    return;
  }

  const hero = world.playerEntity;
  if (!hero) return;
  if (hero.dying) {
    MuHelper.triggerStop();
    MuHelper.setMuHelperStatus(false, 0);
    return;
  }

  if (!wasActive) {
    resetRuntime();
    originalPos = heroTile(hero);
    originMap = world.mapIndex;
    wasActive = true;
  }

  // Lost Tower 1-7 are one map, as are Devias 1-3 and every other numbered
  // area of the Move window: the server answers those with a same-map
  // `MapChanged` that only snaps the position, so the map index alone misses
  // the warp and Regroup walks the length of the map back to the old anchor.
  const tile = heroTile(hero);
  const jumped =
    lastHeroTile !== null && tileDistance(lastHeroTile, tile) > TELEPORT_TILES;
  lastHeroTile = tile;

  if (world.mapIndex !== originMap || jumped) {
    // Warped mid-run: re-anchor the regroup position.
    originalPos = tile;
    originMap = world.mapIndex;
    secondsAway = 0;
    releaseHuntTarget(world, hero);
    retryAfter = new WeakMap();
  }

  repairCooldown -= dt;
  stopRequestCooldown -= dt;
  moveReissueCooldown -= dt;

  // `WorkLoop`: entering a safe zone stops the helper (`TriggerStop`).
  if (hero.attributeSystem?.isAboveZero('inSafeZone')) {
    if (stopRequestCooldown <= 0) {
      stopRequestCooldown = STOP_REQUEST_INTERVAL;
      MuHelper.toggleMuHelper();
    }
    return;
  }

  tickAccum += dt;
  if (tickAccum < TICK_SECONDS) return;
  tickAccum = Math.min(tickAccum - TICK_SECONDS, TICK_SECONDS);

  try {
    restartWhenIdle(world, hero, MuHelperState.config);
    dropStalledRequest(world, hero);
    work(world, hero, MuHelperState.config);
  } catch {
    // `Work` swallows too: one bad tick must not kill the loop.
  }

  if (++loopCounter >= TICKS_PER_SECOND) {
    loopCounter = 0;
    secondsElapsed++;
    if (tileDistance(heroTile(hero), originalPos) > 1) secondsAway++;
    else secondsAway = 0;
  }
}
