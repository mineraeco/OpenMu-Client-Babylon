import { makeObservable, observable, runInAction } from 'mobx';
import { LocalStorage } from '../../core/localStorage';
import { Hero } from './state';
import { characterFavorites, setCharacterFavorite, type FavoriteKind, type FavoriteLists } from './hunting';

/**
 * The starred rows of the Spots menu and the Move window, per character. On a server with the hero
 * module (MekkaMU) they live in the server's `mu_plugins.character_favorite`, so another character, on
 * this browser or another, never sees them. Elsewhere they stay in this browser, under the character's name.
 */

type Lists = FavoriteLists & { owner: string };

const LOCAL_KEY = 'mu-favourites';
const empty = (owner: string): Lists => ({ owner, spot: [], warp: [] });

function localKey(owner: string) {
  return `${LOCAL_KEY}:${owner}`;
}

function loadLocal(owner: string): Lists {
  try {
    const saved = JSON.parse(LocalStorage.load(localKey(owner)) ?? '{}') as Partial<FavoriteLists>;
    const strings = (value: unknown) => Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : [];
    return { owner, spot: strings(saved.spot), warp: strings(saved.warp) };
  } catch {
    return empty(owner);
  }
}

export const Favorites = new class {
  lists: Lists = empty('');
  /** The character the lists were asked for, and whether the server keeps them. */
  private asked = '';
  private remote = true;

  constructor() {
    makeObservable<this, 'asked' | 'remote'>(this, { lists: observable.ref, asked: false, remote: false });
  }

  /** The current character's starred keys of `kind`, in the order they were starred. */
  keys(kind: FavoriteKind): readonly string[] {
    this.load();
    return this.lists.owner === Hero.name ? this.lists[kind] : [];
  }

  has(kind: FavoriteKind, key: string): boolean {
    return this.keys(kind).includes(key);
  }

  toggle(kind: FavoriteKind, key: string): void {
    const owner = Hero.name;
    if (!owner || this.lists.owner !== owner) return;
    const on = !this.lists[kind].includes(key);
    const next = { ...this.lists, [kind]: on ? [...this.lists[kind], key] : this.lists[kind].filter(k => k !== key) };
    runInAction(() => (this.lists = next));
    if (!this.remote) {
      LocalStorage.save(localKey(owner), JSON.stringify({ spot: next.spot, warp: next.warp }));
      return;
    }
    setCharacterFavorite(kind, key, on).then(
      lists => { if (Hero.name === owner) runInAction(() => (this.lists = { owner, ...lists })); },
      () => { /* Kept as shown; the next character load asks again. */ },
    );
  }

  /** Asks once per character; read from a render, so nothing observable changes before the answer. */
  private load(): void {
    const owner = Hero.name;
    if (!owner || this.asked === owner) return;
    this.asked = owner;
    characterFavorites().then(
      lists => {
        this.remote = true;
        if (Hero.name === owner) runInAction(() => (this.lists = { owner, ...lists }));
      },
      () => {
        // No hero module on this server: this browser keeps them, per character.
        this.remote = false;
        if (Hero.name === owner) runInAction(() => (this.lists = loadLocal(owner)));
      },
    );
  }
}();
