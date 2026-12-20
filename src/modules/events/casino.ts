import { observable, runInAction } from 'mobx';
import { t } from '../../i18n';
import { casinoSpinRequest, listenCasino, type CasinoPrize, type CasinoState } from '../hero/hunting';
import type { EventLayer } from './layer';

/**
 * MekkaMU: Moss's casino in Elbeland. Talking to Moss opens the window with the prize table (`hero/hunting.ts`);
 * each spin asks the server, which takes the WCoin and hands the prize over.
 * Read by `versions/shared/ui/windows/events/casinoWindow.tsx`.
 */

const state = observable(
  { table: null as CasinoState | null, spinning: false, last: null as CasinoPrize | null, message: null as string | null },
  {},
  { deep: false }
);

/** Moss's window, or null when it is closed. */
export function casinoState(): { table: CasinoState; spinning: boolean; last: CasinoPrize | null; message: string | null } | null {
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

/** One spin; the prize or the refusal shows in the window. Returns the prize, for the wheel to land on. */
export async function spinCasino(): Promise<CasinoPrize | null> {
  if (!state.table || state.spinning) return null;
  runInAction(() => {
    state.spinning = true;
    state.message = null;
  });
  const answer = await casinoSpinRequest().catch(() => ({ refusal: 'failed' } as const));
  runInAction(() => {
    state.spinning = false;
    if (state.table && typeof (answer as { wcoin?: number }).wcoin === 'number') {
      state.table = { ...state.table, wcoin: (answer as { wcoin: number }).wcoin };
    }
    if (answer.refusal) {
      state.message = refusalText(answer.refusal);
      return;
    }
    state.last = 'prize' in answer ? answer.prize ?? null : null;
  });
  return answer.refusal ? null : state.last;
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
