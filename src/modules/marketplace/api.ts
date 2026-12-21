import type { MarketFeedPage } from '../../core/marketFeed';
import type { MarketCurrency } from '../../core/marketCurrency';
import { sessionNonce } from '../../controllers/net/sessionNonce';
import { marketApiUrl } from '../servers/serverServices';
import type { Item } from '../../ecs/world';

/**
 * The window's side of the marketplace service.
 *
 * Nothing here sends an account name. The service works out who is calling
 * from a ticket it minted for whoever the proxy saw log in on this page's
 * game socket, so the only credential the window holds is the nonce already
 * on that socket's URL. A window that asked "list this as Bob" would be
 * ignored, which is the point.
 *
 * Every commit (list, buy, cancel, collect) is three steps: the service
 * answers with a signed token, the window relays it to the game server
 * (`gameBridge.ts`), and then tells the service to settle by reading the
 * game database. The service never moves an item or a Zen itself.
 */

export type ListingState =
  | 'pending'
  | 'active'
  | 'claimed'
  | 'sold'
  | 'paid'
  | 'returning'
  | 'cancelled';

export type ApiListing = {
  id: string;
  seller: string;
  sellerCharacter?: string;
  price: number;
  currency?: MarketCurrency;
  item: Item;
  category: string;
  state: ListingState;
  buyer: string | null;
  listedAt: number;
  /** Zen waiting for the seller, on a sold row; null once paid. */
  proceeds?: number | null;
};

/** A signed escrow token, lowercase hex, for `gameBridge.sendEscrow`. */
export type Token = string;

export class MarketError extends Error {
  constructor(
    message: string,
    readonly status: number,
    /** The service is telling us to get a new ticket and try again. */
    readonly retry = false
  ) {
    super(message);
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${marketApiUrl()}${path}`, {
    // Nothing is cookie-authenticated, and the preflight allows no header but
    // Content-Type, so the ticket rides in the body or the query string.
    credentials: 'omit',
    headers: { 'Content-Type': 'application/json' },
    ...init,
  });

  const body = (await response.json().catch(() => ({}))) as { error?: string; retry?: boolean };

  if (!response.ok) {
    throw new MarketError(body.error ?? `HTTP ${response.status}`, response.status, body.retry);
  }
  return body as T;
}

type Ticket = { ticket: string };

let held: Ticket | null = null;
let heldAt = 0;
let generation = 0;

export function clearMarketTicket(): void {
  generation++;
  held = null;
}

function checkSession(expected: number): void {
  if (expected !== generation) throw new MarketError('Market session changed', 401);
}

/** Re-exchanged before it can fail rather than after. */
const TICKET_LIFE_MS = 9 * 60 * 1000;

/**
 * Held in a module variable rather than in the observable state: nothing
 * draws it, and an observable copy of a credential is one more place it lives.
 */
async function ticket(expected: number, fresh = false): Promise<Ticket> {
  if (!fresh && held && Date.now() - heldAt < TICKET_LIFE_MS) return held;

  const received = await request<Ticket>('/session', {
    method: 'POST',
    body: JSON.stringify({ session: sessionNonce() }),
  });
  checkSession(expected);
  held = received;
  heldAt = Date.now();
  return held;
}

/** Runs a call, exchanging the ticket once if the service says it is stale. */
async function withTicket<T>(run: (t: Ticket) => Promise<T>): Promise<T> {
  const expected = generation;
  async function attempt(fresh: boolean) {
    const credential = await ticket(expected, fresh);
    checkSession(expected);
    const response = await run(credential);
    checkSession(expected);
    return response;
  }
  try {
    return await attempt(false);
  } catch (error) {
    checkSession(expected);
    if (error instanceof MarketError && error.status === 401) return attempt(true);
    throw error;
  }
}

/**
 * A commit body.
 *
 * The nonce rides on every one of these, not only on the exchange. A ticket
 * outlives the socket it was minted for, so the service asks the proxy again
 * before it signs an escrow token; a body without the nonce is refused as a
 * session it cannot recognise, however fresh the ticket is.
 */
function post<T>(path: string, body: Record<string, unknown>) {
  return withTicket(t =>
    request<T>(path, {
      method: 'POST',
      body: JSON.stringify({ ticket: t.ticket, session: sessionNonce(), ...body }),
    })
  );
}

const listingPath = (id: string, action: string) =>
  `/listings/${encodeURIComponent(id)}/${action}`;

export function browse(options: { category?: string; limit?: number; offset?: number } = {}) {
  return withTicket(t => {
    const query = new URLSearchParams({ ticket: t.ticket });
    if (options.category && options.category !== 'all') query.set('category', options.category);
    if (options.limit !== undefined) query.set('limit', String(options.limit));
    if (options.offset !== undefined) query.set('offset', String(options.offset));
    return request<{ total: number; listings: ApiListing[] }>(`/listings?${query}`);
  });
}

export function notifications() {
  return withTicket(t => request<{ count: number }>(`/notifications?ticket=${encodeURIComponent(t.ticket)}`));
}

export function feed(tab: 'browse' | 'mine', category: string, sort: string, offset: number, after?: string) {
  return withTicket(t => {
    const query = new URLSearchParams({ ticket: t.ticket, tab, category, sort, offset: String(offset) });
    if (after) query.set('after', after);
    return request<MarketFeedPage>(`/feed?${query}`);
  });
}

export function mine(summary = false) {
  return withTicket(t =>
    request<{ listings: ApiListing[]; balance: number; automaticPayout?: boolean; currencies?: MarketCurrency[]; wcoin?: number | null; offers?: ApiOffer[] }>(
      `/mine?ticket=${encodeURIComponent(t.ticket)}${summary ? "&summary=1" : ""}`
    )
  );
}

/**
 * An item up to negotiate (ours): no price and no escrow. The item stays in the seller's bag, a
 * buyer whispers the seller's character, and the deal is a trade in game. The service never names
 * the seller's account.
 */
export type ApiOffer = {
  id: string;
  sellerCharacter: string;
  item: Item;
  category: string;
  /** What the seller wants for it, if they said; one line. */
  note: string;
  listedAt: number;
  expiresAt: number;
};

/** Every advert up; a service from before them answers 404. */
export function offers() {
  return withTicket(t => request<{ offers: ApiOffer[] }>(`/offers?ticket=${encodeURIComponent(t.ticket)}`));
}

export function removeOffer(id: string) {
  return post<{ removed: boolean }>(`/offers/${encodeURIComponent(id)}/remove`, {});
}

type ListInput = {
  lot?: import('@/core/marketCurrency').CurrencyLot;
  character: string;
  /** The bag slot the item sits in; the game server takes it from there. */
  slot: number;
  price: number;
  currency?: MarketCurrency;
  category: string;
  item: Item;
};

/** Asks for a listing. It is `pending` until the game server has taken the item. */
export function list(input: ListInput) {
  return post<{ listing: ApiListing; token: Token }>('/listings', input);
}

/**
 * Tells the service to read the game database and move the listing on. Called
 * after every result packet, whatever its status. A successful list result
 * carries the item as the server serialised it; the service keeps those bytes.
 */
export function settle(id: string, item?: number[]) {
  return post<{ listing: ApiListing }>(listingPath(id, 'settle'), item ? { item } : {});
}

/** Reserves a listing for this buyer. 409 when somebody else got it first. */
export function claim(id: string, character: string, currency?: MarketCurrency) {
  return post<{ listing: ApiListing; token: Token }>(listingPath(id, 'claim'), { character, currency });
}

/** Gives a claim back after the game server refused the buy. */
export function release(id: string) {
  return post<{ listing: ApiListing }>(listingPath(id, 'release'), {});
}

/** A null token means the row was still pending and is cancelled outright. */
export function cancel(id: string, character: string) {
  return post<{ listing: ApiListing; token: Token | null }>(listingPath(id, 'cancel'), {
    character,
  });
}

export type Payout = { listingId: string; token: Token; amount: number; currency?: MarketCurrency };

/** One token per sold box; the game server pays each into the wallet. */
export function payout(character: string) {
  return post<{ payouts: Payout[]; total: number }>('/payout', { character });
}

export function settlePayout() {
  return post<{ paid: number; remaining: number }>('/payout/settle', {});
}

/** One thing that happened to this player in the market, as the service tells it. */
export type HistoryEntry = {
  id: string;
  kind: 'sale' | 'purchase' | 'payout';
  item: Item | null;
  zen: number;
  currency?: MarketCurrency;
  status: 'success' | 'failed' | 'pending';
  note: string;
  at: number;
};

export function history() {
  return withTicket(t =>
    request<{ history: HistoryEntry[] }>(`/history?ticket=${encodeURIComponent(t.ticket)}`)
  );
}

/** `upgradeCents`: what moving the running paid pass up to this plan costs now (the difference for the days left), or null. */
export type VipPlan = { coinsPerReset: number; dailyCoinLimit: number; tier: number; level: number; xp: number; stats: boolean; master: boolean; cents: number; upgradeCents?: number | null;
  /** Hours of /offlevel a day; null when the server sets no limit. */
  offlineHours?: number | null };
/** `paidTier` / `until`: the running paid pass and when it ends (0 / null without one; the trial is not a paid pass). */
export type VipStatus = { tier: number; plans: VipPlan[]; checkout: boolean; paidTier?: number; until?: string | null;
  /** Seconds of /offlevel the account has left today; null when its plan sets no limit. */
  offlineSecondsLeft?: number | null };

export const vipStatus = () => post<VipStatus>('/vip', {});
export const vipCheckout = (tier: number, attempt: string) => post<{ url: string }>('/vip/checkout', { tier, attempt });
/** MekkaMU: the checkout of a WCoin loan of the Clã Bancário (`marketplace/server/loan.ts`). */
export const loanCheckout = (coins: number, attempt: string) => post<{ url: string }>('/loan/checkout', { coins, attempt });
