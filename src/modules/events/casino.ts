import { observable, runInAction } from 'mobx';
import { t } from '../../i18n';
import { casinoSpinRequest, listenCasino, type CasinoPrize, type CasinoSpin, type CasinoState } from '../hero/hunting';
import { Hero } from '../hero';
import type { EventLayer } from './layer';

/**
 * MekkaMU: Moss's casino in Elbeland. Talking to Moss opens the window with the prize table (`hero/hunting.ts`);
 * each spin asks the server, which takes the WCoin and hands the prize over.
 * Read by `versions/shared/ui/windows/events/casinoWindow.tsx`.
 */

const state = observable(
  { table: null as CasinoState | null, spinning: false, last: null as CasinoPrize[] | null, message: null as string | null },
  {},
  { deep: false }
);

/** Moss's window, or null when it is closed. */
export function casinoState(): { table: CasinoState; spinning: boolean; last: CasinoPrize[] | null; message: string | null } | null {
  return state.table && { table: state.table, spinning: state.spinning, last: state.last, message: state.message };
}

export function closeCasino(): void {
  runInAction(() => {
    state.table = null;
    state.last = null;
    state.message = null;
  });
}

/** Why the server refused a spin, as the line the hero reads. */
function refusalText(refusal: string): string {
  switch (refusal) {
    case 'wcoin': return t('event.casinoNoWCoin');
    case 'inventory': return t('event.casinoInventory');
    case 'npc': return t('event.casinoAway');
    default: return t('event.casinoFailed');
  }
}

/** One spin or a batch; the prizes or the refusal show in the window. Returns the prizes, for the wheel. */
export async function spinCasino(count = 1): Promise<CasinoPrize[] | null> {
  if (!state.table || state.spinning) return null;
  runInAction(() => {
    state.spinning = true;
    state.message = null;
  });
  const answer: CasinoSpin = await casinoSpinRequest(count).catch(() => ({ refusal: 'failed' }));
  const prizes = answer.prizes ?? (answer.prize ? [answer.prize] : []);
  runInAction(() => {
    state.spinning = false;
    if (state.table && typeof answer.wcoin === 'number') state.table = { ...state.table, wcoin: answer.wcoin };
    if (answer.refusal) {
      state.message = refusalText(answer.refusal);
      return;
    }
    state.last = prizes;
    // A batch that ended early says why, under its prizes.
    if (answer.stopped) state.message = t('event.casinoStopped', { done: prizes.length, reason: refusalText(answer.stopped) });
  });
  // The inventory's WCoin follows once the wheel stopped, when the server shows the prizes too.
  if (typeof answer.wcoin === 'number') {
    const wcoin = answer.wcoin;
    window.setTimeout(() => runInAction(() => (Hero.wcoin = wcoin)), prizes.length > 1 ? 1400 : 3400);
  }
  return answer.refusal ? null : prizes;
}

function receive(next: CasinoState): void {
  runInAction(() => {
    state.table = next;
    state.message = null;
  });
}

/** Registers the casino's listener; the events module installs it (module.ts). */
export function installCasino(): void {
  listenCasino(receive);
}

export const casinoLayer: EventLayer = {
  name: 'casino',
  reset: closeCasino,
  state: () => ({ open: state.table !== null, running: false }),
};
