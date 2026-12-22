/**
 * The achievement titles shown above the characters (MekkaMU). The server knows the title of every online character
 * (`AchievementTitles` in openmu/plugins); the client asks for the names in scope, the hero's included, eight at a
 * time, and asks again for a name after a minute. A title change of the hero is asked for at once.
 */
import { observable, runInAction } from 'mobx';
import { clearDyes, setDyesOf } from '@/controllers/actors/dyes';
import { Ecs } from '../../ecs/current';
import { characterTitles, type ShownTitle } from './hunting';

/** Seconds between two looks at the characters in scope. */
const SCAN_SECONDS = 3;
/** How long a name's title is trusted before it is asked for again. */
const TITLE_TTL_MS = 60_000;
/** Names one request carries (`HuntingPanel` takes 192 bytes). */
const BATCH = 8;

const shown = observable.map<string, ShownTitle | null>();
/** MekkaMU: the gens of the characters in scope (1 Duprian, 2 Vanert), asked with their titles. */
const gens = observable.map<string, 1 | 2>();
const askedAt = new Map<string, number>();
let timer: ReturnType<typeof setInterval> | undefined;
let busy = false;

const hero = observable.box<{ attack: number; defense: number }>({ attack: 0, defense: 0 }, { deep: false });

/** The attack and defense of the hero's title, for the character window. Observable. */
export function heroTitleBonus(): { attack: number; defense: number } {
  return hero.get();
}

/** Remembers the bonus of the hero's title (from the achievements tab). */
export function setHeroTitleBonus(attack: number, defense: number) {
  const now = hero.get();
  if (now.attack !== attack || now.defense !== defense) runInAction(() => hero.set({ attack, defense }));
}

/** The title the named character shows, or null. Observable. */
export function titleOf(name: string | undefined): ShownTitle | null {
  return name ? shown.get(name.trimEnd()) ?? null : null;
}

/** The gens of the named character (1 Duprian, 2 Vanert), or null. Observable. */
export function gensOf(name: string | undefined): 1 | 2 | null {
  return name ? gens.get(name.trimEnd()) ?? null : null;
}

/** Forgets what the character showed, so that the next look asks the server (after the hero changed the title). */
export function refreshTitle(name: string) {
  askedAt.delete(name.trimEnd());
  void scan();
}

async function scan() {
  const world = Ecs.world;
  if (!world || busy) return;
  const now = Date.now();
  const names: string[] = [];
  for (const entity of world.with('objectNameInWorld', 'playerAnimation')) {
    if (entity.objOutOfScope) continue;
    const name = entity.objectNameInWorld.trimEnd();
    if (name && now - (askedAt.get(name) ?? 0) >= TITLE_TTL_MS && !names.includes(name)) names.push(name);
  }
  if (!names.length) return;
  busy = true;
  try {
    for (let i = 0; i < names.length; i += BATCH) {
      const batch = names.slice(i, i + BATCH);
      const reply = await characterTitles(batch);
      runInAction(() => {
        for (const name of batch) {
          askedAt.set(name, Date.now());
          shown.set(name, reply.titles[name] ?? null);
          const dyes = reply.dyes[name];
          setDyesOf(name, dyes?.[0] ?? 0, dyes?.[1] ?? 0, dyes?.[2] ?? 0, dyes?.[3] ?? 0);
          const member = reply.gens[name];
          if (member) gens.set(name, member);
          else gens.delete(name);
        }
      });
    }
  } catch {
    // Not connected yet, or the server has no achievements: try again on the next look.
  } finally {
    busy = false;
  }
}

/** Starts looking at the characters in scope. */
export function installTitles() {
  if (timer !== undefined) clearInterval(timer);
  shown.clear();
  gens.clear();
  clearDyes();
  askedAt.clear();
  setHeroTitleBonus(0, 0);
  timer = setInterval(() => void scan(), SCAN_SECONDS * 1000);
}
