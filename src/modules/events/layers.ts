import type { EventLayer } from './layer';
import { matchNoticesLayer } from './matchNotices';
import { invasionLayer } from './invasion';
import { bloodCastleLayer } from './bloodCastle';
import { chaosCastleLayer } from './chaosCastle';
import { devilSquareLayer } from './devilSquare';
import { duelLayer } from './duel';
import { doppelgangerLayer } from './doppelganger';
import { imperialGuardianLayer } from './imperialGuardian';
import { crywolfLayer } from './crywolf';
import { goldenArcherLayer } from './goldenArcher';
import { kanturuLayer } from './kanturu';
import { castleSiegeLayer } from './castleSiege';
import { castleSeniorLayer } from './castleSenior';
import { towerLayer } from './tower';
import { casinoLayer } from './casino';
import { bichoLayer } from './bicho';
import { loansLayer } from './loans';
import { coliseumLayer } from './coliseum';
import { scheduleLayer } from './schedule';

/**
 * THE list. Every event in the game is one entry here, and adding an event
 * is adding one line. Nothing else in the codebase enumerates them.
 *
 * Order is update order. Nothing reads another entry today, so it is only
 * the order the HUD's readers settle in: the shared countdown line first,
 * then the three events.
 */
export const EVENT_LAYERS: readonly EventLayer[] = [
  matchNoticesLayer, // the 30 s state line + invasion banners, every map
  invasionLayer, // dragon invasion sky FX and sounds, every map
  bloodCastleLayer,
  devilSquareLayer,
  chaosCastleLayer,
  duelLayer,
  doppelgangerLayer,
  imperialGuardianLayer, // Jerint's card and the fortress clock
  crywolfLayer,
  goldenArcherLayer, // Rena registration dialog, no match of its own
  kanturuLayer, // the Refinery Tower gateway and the in-event figure
  castleSiegeLayer, // the guardsman's registration window
  castleSeniorLayer, // the Senior's castle management and the Land of Trials guard
  towerLayer, // the infinite tower's window and clock
  casinoLayer, // Moss's casino window
  bichoLayer, // the Bicheiro's window
  loansLayer, // the Emissário do Clã Bancário's window
  coliseumLayer, // the Coliseum's challenges over the game, the fight's clock and the spectator's view
  scheduleLayer, // when the three events next open, for the HUD rows
];
