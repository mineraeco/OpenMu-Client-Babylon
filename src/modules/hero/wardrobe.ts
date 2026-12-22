/**
 * MekkaMU: the wardrobe (owner, 21 December 2026). The dyes the account bought in the WCoin shop, and the one the hero
 * wears on its wings and its cape; the server tells everyone online when a character changes them
 * (`openmu/plugins/GameLogic/Hunting/Dyes`). Read by `versions/shared/ui/hud/community/wardrobe.tsx`.
 */
import { observable, reaction, runInAction } from 'mobx';
import { ItemShop } from '@/modules/item_shop';
import { setDyesOf } from '@/controllers/actors/dyes';
import { Hero } from '.';
import { dyeRequest, listenDyes, wardrobeRequest, type Wardrobe } from './hunting';

const state = observable(
  { open: false, data: null as Wardrobe | null, busy: false, refusal: null as string | null },
  {},
  { deep: false }
);

/** The wardrobe window, or null when it is closed. */
export function wardrobeState(): { data: Wardrobe | null; busy: boolean; refusal: string | null } | null {
  return state.open ? { data: state.data, busy: state.busy, refusal: state.refusal } : null;
}

export async function openWardrobe(): Promise<void> {
  runInAction(() => {
    state.open = true;
    state.refusal = null;
  });
  const data = await wardrobeRequest().catch(() => null);
  runInAction(() => {
    if (data) state.data = data;
    else state.refusal = 'failed';
  });
}

/** The colours the account has, for the shop. Observable. */
export function ownedDyes(): readonly number[] {
  return state.data?.owned ?? [];
}

async function refreshOwned(): Promise<void> {
  const data = await wardrobeRequest().catch(() => null);
  if (data) runInAction(() => (state.data = data));
}

export function closeWardrobe(): void {
  runInAction(() => (state.open = false));
}

export function toggleWardrobe(): void {
  if (state.open) closeWardrobe();
  else void openWardrobe();
}

/** Puts a dye on the hero's wings and cape, or on the armour, 0 for their own colours. */
export async function chooseDye(dye: number, part: 'all' | 'armor' | 'weapon' = 'all'): Promise<void> {
  if (state.busy) return;
  runInAction(() => {
    state.busy = true;
    state.refusal = null;
  });
  const answer = await dyeRequest(part, dye).catch(() => ({ refusal: 'failed', dyes: undefined }));
  runInAction(() => {
    state.busy = false;
    state.refusal = answer.refusal;
    if (answer.dyes) {
      state.data = answer.dyes;
      if (Hero.name) setDyesOf(Hero.name, answer.dyes.wing, answer.dyes.cape, answer.dyes.armor ?? 0, answer.dyes.weapon ?? 0);
    }
  });
}

/** Hears the dyes the characters online change; the hero module installs it. */
export function installWardrobe(): void {
  listenDyes(change => setDyesOf(change.name, change.wing, change.cape, change.armor ?? 0, change.weapon ?? 0));
  // A colour bought while the wardrobe is open shows unlocked once the shop closes; the shop knows the colours the
  // account has, which it doesn't sell twice.
  reaction(() => ItemShop.open, open => {
    if (!open && state.open) void openWardrobe();
    if (open) void refreshOwned();
  });
  // A purchase moves the balance: a colour bought shows as the account's at once.
  reaction(() => ItemShop.open && ItemShop.balances?.join(','), () => {
    if (ItemShop.open) void refreshOwned();
  });
}
