import { defineModule } from '../module';
import { installWorldEvents } from './worldSchedule';
import { installDuel } from './duel';
import { installMatchNotices } from './matchNotices';
import { installInvasion } from './invasion';
import { installBloodCastle } from './bloodCastle';
import { installChaosCastle } from './chaosCastle';
import { installDevilSquare } from './devilSquare';
import { installCrywolf } from './crywolf';
import { installGoldenArcher } from './goldenArcher';
import { installKanturu } from './kanturu';
import { installCastleSiege } from './castleSiege';
import { installDoppelganger } from './doppelganger';
import { installCastleSenior } from './castleSenior';
import { installTower } from './tower';
import { installCasino } from './casino';
import { installBicho } from './bicho';
import { installLoans } from './loans';
import { installColiseum } from './coliseum';
import { installRaklion } from './raklion';
import { installImperialGuardian } from './imperialGuardian';

// Optional: a server may run without events (readme.md "When it is off"). A packet several entries
// handle runs them in this order (`MiniGameOpeningState`: Blood Castle, Chaos Castle, Devil Square).
export default defineModule({
  id: 'events',
  install(api) {
    installWorldEvents(api);
    installDuel();
    installMatchNotices();
    installInvasion();
    installBloodCastle();
    installChaosCastle();
    installDevilSquare();
    installCrywolf();
    installGoldenArcher();
    installKanturu();
    installCastleSiege();
    installDoppelganger();
    installCastleSenior();
    installRaklion();
    installImperialGuardian();
    installTower();
    installCasino();
    installBicho();
    installLoans();
    installColiseum();
  },
});
