import { makeObservable, observable, runInAction } from 'mobx';
import { Ecs } from '@/ecs/current';
import { t } from '@/i18n';
import { Social } from '../social/social';
import { onMapChanged, onMapChangeRequested, warpCommandRequest } from '../warp';
import { MuHelper } from '../mu_helper';
import { Hero } from './state';
import { huntingSpotRoute, type HuntingSpot } from './hunting';

type Tile = { x: number; y: number };
const distance = (a: Tile, b: Tile) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
const tile = (pos: { x: number; z: number }) => ({ x: Math.floor(pos.x), y: Math.floor(pos.z) });

/**
 * MekkaMU: the Go button of the Spots menu. Moves to the spot's map through the Move entry the server picks,
 * walks to the spot's center and starts the MU helper there, as the party visit does for a member.
 */
export const SpotTravel = new class {
  target: HuntingSpot | null = null;
  private cancelTrip?: () => void;

  constructor() {
    makeObservable(this, { target: observable.ref });
  }

  cancel() {
    runInAction(() => (this.target = null));
    this.cancelTrip?.();
    this.cancelTrip = undefined;
  }

  start(spot: HuntingSpot) {
    this.cancel();
    const traveler = Hero.name;
    if (!Ecs.world?.playerEntity) return;
    runInAction(() => (this.target = spot));
    let active = true;
    let timer: ReturnType<typeof setTimeout>;
    let offMap: (() => void) | undefined;
    let offRequest: (() => void) | undefined;
    let routed = false;
    let previous: Tile | undefined;
    let stalled = 0;
    let walking = false;
    this.cancelTrip = () => {
      active = false;
      clearTimeout(timer);
      offMap?.();
      offRequest?.();
    };
    const fail = () => {
      if (!active) return;
      this.cancel();
      Social.errorMessage(t('spots.cannotReach', { name: spot.name }));
    };
    // The helper would walk off to its own targets on the way.
    if (MuHelper.active) MuHelper.triggerStop();
    const advance = async () => {
      if (!active) return;
      const world = Ecs.world;
      const hero = world?.playerEntity;
      if (!world || !hero || hero.dying || Hero.name !== traveler) { this.cancel(); return; }
      try {
        // Asked once, on the spot's map too: a Move entry can land much closer than the walk (Devias 3 from the town).
        if (!routed) {
          const route = await huntingSpotRoute(spot);
          if (!active) return;
          routed = true;
          if (!route || (route.warp === null && world.mapIndex !== spot.map)) { fail(); return; }
          if (route.warp !== null) {
            timer = setTimeout(fail, 30000);
            offRequest = onMapChangeRequested(map => {
              if (map !== spot.map) { fail(); return; }
              clearTimeout(timer);
              offRequest?.();
            });
            offMap = onMapChanged(map => {
              clearTimeout(timer);
              offMap?.();
              if (map !== spot.map) { fail(); return; }
              // The server parks the hero until the new map's objects are in scope.
              timer = setTimeout(() => void advance(), 1000);
            });
            warpCommandRequest(route.warp);
            return;
          }
        }
        if (world.mapIndex !== spot.map) { fail(); return; }

        const from = tile(hero.transform.pos);
        if (distance(from, spot) <= 1) {
          this.cancel();
          // The helper itself refuses in a safe zone.
          if (!MuHelper.active) MuHelper.toggleMuHelper();
          return;
        }
        stalled = previous && distance(from, previous) === 0 ? stalled + 1 : 0;
        previous = from;
        // A monster hitting the hero stops the walk again and again on the way: only a hero stuck for
        // about 15 seconds gives up.
        if (stalled >= 20) { fail(); return; }
        // Walk once, and again as soon as something stopped the hero on the way (a hit, a click, a monster in the path).
        if (!walking || stalled >= 1) {
          const path = world.pathfinder.search(from, spot);
          const last = path.at(-1);
          if (!last || distance(last, spot) > 1) { fail(); return; }
          const move = hero.playerMoveTo;
          Object.assign(move.point, last);
          move.handled = false;
          move.sendToServer = true;
          walking = true;
        }
        timer = setTimeout(() => void advance(), 750);
      } catch { fail(); }
    };
    void advance();
  }
}();
