import { Favorites } from '../hero/favorites';

/**
 * Starred rows of the move list (`MoveReq_eng.bmd` indices), kept at the top
 * of the window so the two or three maps a character actually travels to
 * stop being a scroll away.
 *
 * The warp itself is the same `WarpCommandRequest` the row always sent; the
 * stars are the character's own (`Favorites`: on the server where it keeps
 * them, else in this browser under the character's name).
 */
export const WarpFavourites = {
  has(index: number): boolean {
    return Favorites.has('warp', String(index));
  },

  get count(): number {
    return Favorites.keys('warp').length;
  },

  toggle(index: number): void {
    Favorites.toggle('warp', String(index));
  },
};
