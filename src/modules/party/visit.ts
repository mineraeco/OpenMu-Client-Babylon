import { Ecs } from '@/ecs/current';
import { t } from '@/i18n';
import { Hero } from '../hero';
import { Social } from '../social/social';
import { onMapChanged, onMapChangeRequested, warpCommandRequest } from '../warp';
import { locatePartyMember } from './recruitment';
import { MuHelper } from '../mu_helper';

type Tile = { x: number; y: number };
const distance = (a: Tile, b: Tile) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));

/** A single trip. The server selects an ordinary Move gate, and only reveals current party members. */
export const PartyVisit = new class {
  target: string | null = null;
  private cancelTrip?: () => void;

  cancel() {
    this.target = null;
    this.cancelTrip?.();
    this.cancelTrip = undefined;
  }

  start(name: string) {
    this.cancel();
    const world = Ecs.world;
    let hero = world?.playerEntity;
    const traveler = Hero.name;
    if (!hero || !world || name === Hero.name || !Social.partyMembers.some(m => m.name === name)) return;
    this.target = name;
    let active = true;
    let timer: ReturnType<typeof setTimeout>;
    let offMap: (() => void) | undefined;
    let offRequest: (() => void) | undefined;
    let requestedMap: number | undefined;
    let destination: Tile | undefined;
    let walkedTo: Tile | undefined;
    let previous: Tile | undefined;
    let stalled = 0;
    const tile = (pos: { x: number; z: number }) => ({ x: Math.floor(pos.x), y: Math.floor(pos.z) });
    this.cancelTrip = () => {
      active = false;
      clearTimeout(timer);
      offMap?.();
      offRequest?.();
      if (hero && walkedTo && Ecs.world?.playerEntity === hero && distance(walkedTo, hero.playerMoveTo.point) === 0) {
        Object.assign(hero.playerMoveTo.point, tile(hero.transform.pos));
        hero.playerMoveTo.handled = false;
        hero.playerMoveTo.sendToServer = true;
      }
    };
    const fail = () => {
      if (!active) return;
      this.cancel();
      Social.errorMessage(t('party.cannotReach', { name }));
    };
    const current = () => Ecs.world === world && Hero.name === traveler && !world.playerEntity?.dying && Social.partyMembers.some(m => m.name === name);
    const advance = async () => {
      if (!active) return;
      if (!current()) { this.cancel(); return; }
      try {
        const location = await locatePartyMember(name);
        if (!active) return;
        if (!current()) { this.cancel(); return; }
        if (!location || !world.playerEntity) { fail(); return; }
        // After client-ready the server can replace the local hero with its newly scoped entity.
        if (hero !== world.playerEntity) {
          hero = world.playerEntity;
          destination = walkedTo = previous = undefined;
          stalled = 0;
        }
        if (location.map !== world.mapIndex) {
          if (location.warp == null || requestedMap !== undefined) { fail(); return; }
          requestedMap = location.map;
          timer = setTimeout(fail, 30000);
          offRequest = onMapChangeRequested(map => {
            if (map !== requestedMap) { fail(); return; }
            clearTimeout(timer); // The server accepted the Move. Terrain loading has its own recovery.
            offRequest?.();
          });
          offMap = onMapChanged(map => {
            clearTimeout(timer);
            offMap?.();
            if (map !== requestedMap) { fail(); return; }
            void advance();
          });
          warpCommandRequest(location.warp);
          return;
        }

        if (requestedMap !== undefined && requestedMap !== world.mapIndex) { fail(); return; }
        const from = tile(world.playerEntity.transform.pos);
        if (distance(from, location) <= 1) {
          this.cancel();
          // Arrived next to the member: hunt with them. The helper itself refuses in a safe zone.
          if (!MuHelper.active) MuHelper.toggleMuHelper();
          return;
        }
        stalled = previous && distance(from, previous) === 0 ? stalled + 1 : 0;
        previous = from;
        if (stalled >= 5) { fail(); return; }
        if (!destination || distance(location, destination) > 0) {
          const path = world.pathfinder.search(from, location);
          const last = path.at(-1);
          if (!last || distance(last, location) > 1) { fail(); return; }
          walkedTo = distance(last, location) === 0 ? path.at(-2) ?? last : last;
          const move = world.playerEntity.playerMoveTo;
          Object.assign(move.point, walkedTo);
          move.handled = false;
          move.sendToServer = true;
          destination = location;
        }
        timer = setTimeout(() => void advance(), 1500);
      } catch { fail(); }
    };
    void advance();
  }
}();
