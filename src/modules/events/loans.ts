import { observable, runInAction } from 'mobx';
import { i18n, t } from '../../i18n';
import { listenLoans, loanPayRequest, type LoanArrived, type LoanExpired, type LoanState } from '../hero/hunting';
import { loanCheckout } from '../marketplace/api';
import { Hero } from '../hero';
import { Notices } from '../chat/notices';
import { Social } from '../social/social';
import type { EventLayer } from './layer';

/**
 * MekkaMU: the WCoin loans of the Clã Bancário. Talking to the Emissário (Zyro) opens the window (`hero/hunting.ts`); a
 * new loan is bought through the VIP's Stripe Checkout in a new tab (`marketplace/server/loan.ts`) and its WCoin arrive
 * when the payment is confirmed. Paying a loan back takes the WCoin at once; the last part starts the refund.
 * Read by `versions/shared/ui/windows/events/loanWindow.tsx`.
 */

const state = observable(
  { table: null as LoanState | null, busy: false, message: null as string | null, done: null as string | null },
  {},
  { deep: false }
);

// A checkout that failed is opened again with the same attempt, so Stripe gives back the same session.
const attempts = new Map<number, string>();

/** The Emissário's window, or null when it is closed. */
export function loanState(): { table: LoanState; busy: boolean; message: string | null; done: string | null } | null {
  return state.table && { table: state.table, busy: state.busy, message: state.message, done: state.done };
}

export function closeLoans(): void {
  runInAction(() => {
    state.table = null;
    state.message = null;
    state.done = null;
  });
}

/** The WCoin to pay back for a loan: the coins plus the interest, rounded up (the server's rule too). */
export function owedFor(coins: number, interest: number): number {
  return Math.ceil(coins * (100 + interest) / 100);
}

/** Why the server refused a payment, as the line the hero reads. */
function refusalText(refusal: string): string {
  switch (refusal) {
    case 'wcoin': return t('event.casinoNoWCoin');
    case 'expired': return t('event.loanExpiredRefusal');
    case 'repaid': return t('event.loanRepaidRefusal');
    case 'amount': return t('event.loanAmountRefusal');
    case 'npc': return t('event.loanAway');
    default: return t('event.casinoFailed');
  }
}

/** Pays back part of a loan; the window shows the payment or why it was refused. True when it went through. */
export async function payLoan(loan: string, amount: number): Promise<boolean> {
  if (!state.table || state.busy) return false;
  runInAction(() => {
    state.busy = true;
    state.message = null;
    state.done = null;
  });
  const answer = await loanPayRequest(loan, amount).catch(() => ({ refusal: 'failed', state: undefined }));
  runInAction(() => {
    state.busy = false;
    if (state.table && answer.state) state.table = answer.state;
    state.message = answer.refusal ? refusalText(answer.refusal) : null;
    const repaid = answer.state?.loans.find(item => item.id === loan)?.state === 'repaid';
    state.done = answer.refusal ? null : t(repaid ? 'event.loanRepaid' : 'event.loanPaid', { amount: amount.toLocaleString(i18n.language) });
    if (answer.state) Hero.wcoin = answer.state.wcoin;
  });
  return !answer.refusal;
}

/**
 * Opens the checkout of a new loan in a new tab. The tab is opened before the request, while the click still counts,
 * and closed again when the checkout cannot be had.
 */
export async function borrow(coins: number): Promise<boolean> {
  if (!state.table || state.busy) return false;
  const tab = window.open('about:blank', '_blank');
  runInAction(() => {
    state.message = null;
    state.done = null;
  });
  if (!tab) {
    runInAction(() => { state.message = t('event.loanPopup'); });
    return false;
  }
  tab.opener = null;
  runInAction(() => { state.busy = true; });
  try {
    const attempt = attempts.get(coins) ?? crypto.randomUUID();
    attempts.set(coins, attempt);
    const { url } = await loanCheckout(coins, attempt);
    if (new URL(url).origin !== 'https://checkout.stripe.com') throw new Error('Unexpected checkout URL');
    tab.location.replace(url);
    attempts.delete(coins);
    runInAction(() => { state.done = t('event.loanCheckout'); });
    return true;
  } catch {
    tab.close();
    runInAction(() => { state.message = t('event.loanCheckoutFailed'); });
    return false;
  } finally {
    runInAction(() => { state.busy = false; });
  }
}

function receive(next: LoanState): void {
  runInAction(() => {
    state.table = next;
    state.message = null;
    state.done = null;
  });
}

/** A loan paid since: the golden notice and a line in the log, and the balance. */
function arrived(loan: LoanArrived): void {
  const line = t('event.loanArrived', { coins: loan.coins.toLocaleString(i18n.language) });
  Notices.create(line);
  Social.systemMessage(line);
  runInAction(() => {
    Hero.wcoin = loan.wcoin;
    if (state.table) state.table = { ...state.table, wcoin: loan.wcoin };
  });
}

/** A loan whose time ran out: the notice and a line in the log with what came back, and the balance. */
function expired(loan: LoanExpired): void {
  const line = t('event.loanExpiredNotice', { coins: loan.coins.toLocaleString(i18n.language), returned: loan.returned.toLocaleString(i18n.language) });
  Notices.create(line);
  Social.systemMessage(line);
  runInAction(() => {
    Hero.wcoin = loan.wcoin;
    if (state.table) state.table = { ...state.table, wcoin: loan.wcoin };
  });
}

/** Registers the Emissário's listeners; the events module installs them (module.ts). */
export function installLoans(): void {
  listenLoans(receive, arrived, expired);
}

export const loansLayer: EventLayer = {
  name: 'loans',
  reset: closeLoans,
  state: () => ({ open: state.table !== null, running: false }),
};
