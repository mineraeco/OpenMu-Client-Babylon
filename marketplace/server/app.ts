import { validCurrencyLot } from '../../src/core/marketCurrency';
import { isMarketCurrency, marketCurrencies, maximumPrice } from '../../src/core/marketCurrency';
import { timingSafeEqual } from 'node:crypto';
import { BurstLimit, bucketFor, clientIp } from '../../src/core/rateLimit';
import { NO_BOX, type BoxState, type Boxes } from './boxes';
import { audit } from './db';
import { TOKEN_TTL_S, mintEscrowToken, newBoxId, type EscrowClaims } from './escrowToken';
import {
  confirmLive as confirmLiveWithPresence,
  exchangeSession as exchangeSessionWithPresence,
  verifyTicket,
  type Exchange,
  type Liveness,
} from './identity';
import * as store from './listings';
import { marketFeed } from './feed';
import * as offers from './offers';
import { PENDING_TTL_MS, RETURN_TTL_MS, verdict } from './reconcile';

/**
 * The marketplace's HTTP face.
 *
 * Two rules run through every route here, and both exist because the caller is
 * a browser nobody controls:
 *
 * 1. **The account never comes from the request.** It comes from the ticket,
 *    which this service minted for whoever the proxy said was logged in. A
 *    body saying `seller: "someone-else"` is ignored, not honoured.
 * 2. **Anything that mints a token also proves the socket is still live.** A
 *    ticket is a bearer token with a ten minute life; it is enough to look at
 *    your own listings with, and deliberately not enough to list, buy, cancel
 *    or collect with.
 *
 * Nothing here moves an item. A commit route answers with a signed token; the
 * client sends it to the game server, whose escrow plugin does the move; and
 * the client then reports back to a settle route, which reads the box in
 * Postgres and writes down what it finds. A report that never comes is caught
 * by the sweep, which reads the same boxes.
 */

const ALLOWED_ORIGINS = new Set(
  (process.env.MARKETPLACE_CORS_ORIGIN ?? 'https://play.ignies.net')
    .split(',')
    .map(o => o.trim())
    .filter(Boolean)
);

const TOO_MANY = 'Too many requests. Wait a moment and try again.';
const NAME_RE = /^[A-Za-z0-9]{1,10}$/;
/** Bag slots: the equipment slots are below 12, the extended bag ends at 203. */
const FIRST_BAG_SLOT = 12;
const LAST_BAG_SLOT = 203;
const ITEM_BYTES = 12;

/** Exchanges are cheap for us and expensive upstream, so they are limited hardest. */
const sessionExchanges = new BurstLimit(10, 60_000);
/** Anything that mints a token: listing, buying, cancelling, collecting. */
const commits = new BurstLimit(30, 60_000);
/** Reads and settles. Generous, because browsing pages through the catalogue. */
const reads = new BurstLimit(240, 60_000);

type AppDeps = {
  vip?: ReturnType<typeof import('./vip').vipService>;
  multipleCurrencies?: boolean;
  automaticPayout?: boolean;
  boxes: Boxes;
  playersOnline?: () => Promise<number | null>;
  shopCatalog?: (version: number[]) => Promise<unknown>;
  /** Signs the tokens; the game server's plugin holds the same one. */
  secret: Uint8Array;
  /** Zen taken from the seller when the item goes into the box. */
  listingFee: number;
  /** Percent of the price kept from the seller's proceeds on a sale. */
  commissionPercent: number;
  confirmLive?: (nonce: unknown, account: string) => Promise<Liveness>;
  exchangeSession?: (nonce: unknown) => Promise<Exchange>;
  now?: () => number;
};

export type App = {
  fetch(req: Request, server: { requestIP(req: Request): { address: string } | null }): Promise<Response>;
  /** Reads the boxes of every row that is waiting on one; what changed. */
  sweep(): Promise<number>;
  /** One listing against its box. */
  reconcile(id: string): Promise<store.Listing | null>;
};

export function commissionOn(price: number, percent: number): number {
  return Math.floor((price * percent) / 100);
}

function corsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get('origin');
  if (!origin || !ALLOWED_ORIGINS.has(origin)) return {};
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '600',
  };
}

function json(body: unknown, status = 200, cors: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...cors },
  });
}

async function readBody(req: Request): Promise<Record<string, unknown>> {
  try {
    const body = await req.json();
    return body && typeof body === 'object' ? (body as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

/** The account this request may act as, or a response saying why not. */
function authenticate(
  body: Record<string, unknown>,
  url: URL,
  cors: Record<string, string>
): { account: string } | { error: Response } {
  const verified = verifyTicket(body.ticket ?? url.searchParams.get('ticket'));
  if (!verified.ok) {
    return { error: json({ error: 'Your session expired.', retry: true }, 401, cors) };
  }
  return { account: verified.account };
}

const hex = (token: Uint8Array) => Buffer.from(token).toString('hex');

/** Twelve bytes the client copied out of the game server's result packet. */
function itemBytes(value: unknown): number[] | null {
  if (!Array.isArray(value) || value.length !== ITEM_BYTES) return null;
  if (!value.every(b => Number.isInteger(b) && b >= 0 && b <= 0xff)) return null;
  return value as number[];
}

/** What the wire bytes say the item is, in the two fields a box can confirm. */
function decodeBytes(bytes: number[]): { group: number; num: number } {
  return { num: bytes[0] + ((bytes[3] & 0x80) << 1), group: (bytes[5] & 0xf0) >> 4 };
}

export function createApp(deps: AppDeps): App {
  const { boxes, secret, listingFee, commissionPercent } = deps;
  const confirmLive = deps.confirmLive ?? confirmLiveWithPresence;
  const exchangeSession = deps.exchangeSession ?? exchangeSessionWithPresence;
  const now = deps.now ?? Date.now;
  const automaticPayout = deps.automaticPayout === true;
  let sweeps = 0;

  function mint(claims: Omit<EscrowClaims, 'expiresAt'>): string {
    return hex(mintEscrowToken({ ...claims, expiresAt: Math.floor(now() / 1000) + TOKEN_TTL_S }, secret));
  }

  /**
   * The extra proof required to mint: the socket behind the nonce must still
   * be logged in as the ticket's account, right now.
   */
  async function authorizeCommit(
    body: Record<string, unknown>,
    account: string,
    cors: Record<string, string>
  ): Promise<Response | null> {
    const live = await confirmLive(body.session, account);
    return live.ok ? null : json({ error: live.message, retry: live.reason === 'unknown' }, 403, cors);
  }

  function locked<T>(row: store.Listing, work: () => Promise<T>): Promise<T> {
    return boxes.withLock && row.boxId ? boxes.withLock(row.boxId, work) : work();
  }

  async function boxOf(listing: store.Listing): Promise<BoxState> {
    // A row from before the escrow has no box; it reads as one that is gone.
    const box = listing.boxId ? await boxes.state(listing.boxId) : NO_BOX;
    if (listing.lot && box.exists && !box.item && box.money === -listing.lot.amount) {
      return { ...box, item: { id: listing.boxId, group: -1, number: listing.lot.currency === 'zen' ? 0 : 1, level: 0, durability: 0 } };
    }
    return box;
  }

  /**
   * Writes what the box says about one listing. When that puts a `pending`
   * row on sale, the catalogue entry is checked against the item row first:
   * the box is what the buyer receives, so the box wins.
   */
  async function reconcileWith(listing: store.Listing, box: BoxState): Promise<store.Listing> {
    if ((listing.state === 'pending' || listing.state === 'active') && box.item?.excellentFlags !== undefined) {
      const flags = box.item.excellentFlags;
      if (listing.item.excellentFlags !== flags || listing.item.isExcellent !== (flags !== 0) || listing.item.wingOptions !== box.item.wingOptions) {
        store.patchItem(listing.id, { excellentFlags: flags, isExcellent: flags !== 0, wingOptions: box.item.wingOptions });
      }
    }
    const next = verdict(listing, box, now());
    if (!next) return listing;
    if (next.anomaly) {
      console.error(`marketplace: listing ${listing.id} ${listing.state} -> ${next.state}: ${next.why}`);
    }
    if (listing.state === 'pending' && next.state === 'active' && box.item) {
      const { item } = listing;
      const { group, number, level } = box.item;
      if (item.group !== group || item.num !== number || (item.lvl ?? 0) !== level) {
        console.error(
          `marketplace: listing ${listing.id} said ${item.group}/${item.num} +${item.lvl ?? 0}, ` +
            `the box holds ${group}/${number} +${level}; corrected`
        );
        store.patchItem(listing.id, { group, num: number, lvl: level });
        audit('listing item corrected', {
          listing: listing.id,
          detail: { said: [item.group, item.num, item.lvl ?? 0], held: [group, number, level] },
        });
      }
    }
    store.apply(listing.id, listing.state, next);
    return store.byId(listing.id) ?? listing;
  }

  async function reconcile(id: string): Promise<store.Listing | null> {
    const listing = store.byId(id);
    if (!listing) return null;
    return locked(listing, async () => {
      const current = store.byId(id);
      if (!current) return null;
      return reconcileWith(current, await boxOf(current));
    });
  }

  async function sweep(): Promise<number> {
    const at = now();
    sweeps += 1;
    offers.purgeExpired(at);
    const rows = [
      ...store.inState('pending', at - PENDING_TTL_MS),
      ...store.inState('claimed'),
      ...store.inState('returning', at - RETURN_TTL_MS),
      ...store.inState('sold'),
      // Nothing should ever move an active listing's box behind the service's
      // back, so those are looked at rarely.
      ...(sweeps % 10 === 1 ? store.inState('active') : []),
    ];

    let changed = 0;
    for (const listing of rows) {
      try {
        const after = await reconcile(listing.id);
        if (after && after.state !== listing.state) changed += 1;
      } catch (error) {
        console.error('marketplace: sweep could not read a box:', error instanceof Error ? error.message : error);
        break;
      }
    }
    return changed;
  }

  async function fetch(
    req: Request,
    server: { requestIP(req: Request): { address: string } | null }
  ): Promise<Response> {
    const url = new URL(req.url);
    const path = url.pathname;
    const cors = corsHeaders(req);
    const ip = bucketFor(clientIp(req, server));

    if (req.method === 'OPTIONS') {
      const allowed = cors['Access-Control-Allow-Origin'] !== undefined;
      return new Response(null, { status: allowed ? 204 : 403, headers: cors });
    }

    try {
      if (path.startsWith('/internal/market/')) {
        const credential = new TextEncoder().encode(req.headers.get('Authorization')?.match(/^Bearer (.+)$/)?.[1] ?? '');
        if (credential.length !== secret.length || !timingSafeEqual(credential, secret)) {
          return json({ error: 'Forbidden' }, 403, {});
        }
        const receipt = path.match(/^\/internal\/market\/payouts\/([a-f0-9-]{36})\/settle$/);
        if (receipt && req.method === 'POST') {
          const row = store.byId(receipt[1]);
          if (row?.state === 'sold') await reconcile(row.id);
          return json({ ok: true }, 200, {});
        }
        const snapshot = path.match(/^\/internal\/market\/item-link\/([a-f0-9-]{36})$/);
        if (snapshot && req.method === 'PUT') {
          const { link } = await readBody(req);
          if (typeof link !== 'string' || !/^[A-Za-z0-9_-]{16}$/.test(link)) return json({ ok: false }, 400, {});
          const saved = store.saveAnnouncementItem(snapshot[1], link);
          return json({ ok: saved }, saved ? 200 : 409, {});
        }
        const ack = path.match(/^\/internal\/market\/announcements\/([a-f0-9-]{36})$/);
        if (ack && req.method === 'POST') {
          store.acknowledgeAnnouncement(ack[1]);
          return json({ ok: true }, 200, {});
        }
        if (req.method !== 'GET') return json({ error: 'Method not allowed' }, 405, {});
        if (path === '/internal/market/announcements') return json(store.announcements(), 200, {});
        if (path === '/internal/market/payouts') {
          if (!automaticPayout) return json([], 200, {});
          return json(store.inState('sold').map(row => ({
            account: row.seller, character: row.sellerCharacter, inventoryId: row.sellerInventoryId, boxId: row.boxId, amount: row.proceeds,
            token: mint({ op: 'collect', currency: row.currency, account: row.seller, character: row.sellerCharacter,
              listingId: row.id, boxId: row.boxId, itemId: row.itemId ?? undefined, amount: row.proceeds ?? 0, fee: 0 }),
          })), 200, {});
        }
        const listingId = path.match(/^\/internal\/market\/operation\/([\w-]+)$/)?.[1];
        const row = listingId && store.byId(listingId);
        if (!row) return json(null, 200, {});
        if (row.state === 'sold') return json({ state: row.state, boxId: row.boxId, account: row.seller,
          character: row.sellerCharacter, inventoryId: row.sellerInventoryId }, 200, {});
        const buying = row.state === 'claimed';
        return json({ state: row.state, boxId: row.boxId, account: buying ? row.buyer : row.seller,
          character: buying ? row.buyerCharacter : row.sellerCharacter }, 200, {});
      }
      if (path === '/api/market/vip/webhook' && req.method === 'POST') {
        return new Response(null, { status: deps.vip ? await deps.vip.webhook(req) : 503 });
      }
      if (path === '/api/market/vip' && req.method === 'POST') {
        if (reads.hammering(ip)) return json({ error: TOO_MANY }, 429, cors);
        const body = await readBody(req);
        const auth = authenticate(body, url, cors);
        if ('error' in auth) return auth.error;
        const info = await deps.vip?.info(auth.account);
        return json(info ?? { error: 'VIP unavailable' }, info ? 200 : 503, cors);
      }
      if (path === '/api/market/vip/checkout' && req.method === 'POST') {
        if (commits.hammering(ip)) return json({ error: 'Rate limit' }, 429, cors);
        const body = await readBody(req);
        const auth = authenticate(body, url, cors);
        if ('error' in auth) return auth.error;
        const refused = await authorizeCommit(body, auth.account, cors);
        if (refused) return refused;
        if (!Number.isInteger(body.tier) || typeof body.attempt !== 'string' || !/^[a-f0-9-]{36}$/.test(body.attempt))
          return json({ error: 'Invalid checkout' }, 400, cors);
        const link = await deps.vip?.buy(auth.account, Number(body.tier), body.attempt);
        return json(link ? { url: link } : { error: 'Checkout unavailable' }, link ? 200 : 503, cors);
      }
      if (path === '/api/market/loan/checkout' && req.method === 'POST') {
        if (commits.hammering(ip)) return json({ error: 'Rate limit' }, 429, cors);
        const body = await readBody(req);
        const auth = authenticate(body, url, cors);
        if ('error' in auth) return auth.error;
        const refused = await authorizeCommit(body, auth.account, cors);
        if (refused) return refused;
        if (!Number.isInteger(body.coins) || typeof body.attempt !== 'string' || !/^[a-f0-9-]{36}$/.test(body.attempt))
          return json({ error: 'Invalid checkout' }, 400, cors);
        const link = await deps.vip?.loans.buy(auth.account, Number(body.coins), body.attempt);
        return json(link ? { url: link } : { error: 'Checkout unavailable' }, link ? 200 : 503, cors);
      }
      if (path === '/api/market/players-online' && req.method === 'GET' && deps.playersOnline) {
        if (reads.hammering(ip)) return json({ error: TOO_MANY }, 429, cors);
        const players = await deps.playersOnline();
        return json({ players }, players === null ? 503 : 200, cors);
      }
      if (path === '/api/market/shop-catalog' && req.method === 'GET' && deps.shopCatalog) {
        if (reads.hammering(ip)) return json({ error: TOO_MANY }, 429, cors);
        const script = url.searchParams.get('script') ?? '';
        if (!/^\d{1,5}\.\d{1,5}\.\d{1,5}$/.test(script)) return json({ error: 'Invalid shop script' }, 400, cors);
        return json(await deps.shopCatalog(script.split('.').map(Number)), 200, cors);
      }
      // ---- identity ------------------------------------------------------

      if (path === '/api/market/session' && req.method === 'POST') {
        if (sessionExchanges.hammering(ip)) return json({ error: TOO_MANY }, 429, cors);

        const body = await readBody(req);
        const exchange = await exchangeSession(body.session);
        if (!exchange.ok) {
          return json({ error: exchange.message, retry: exchange.reason === 'unknown' }, 401, cors);
        }
        return json({ ticket: exchange.ticket.ticket }, 200, cors);
      }

      // ---- reads ---------------------------------------------------------

      if (path === '/api/market/feed' && req.method === 'GET') {
        if (reads.hammering(ip)) return json({ error: TOO_MANY }, 429, cors);
        const auth = authenticate({}, url, cors);
        if ('error' in auth) return auth.error;
        return json(marketFeed(auth.account, now(), url.searchParams), 200, cors);
      }

      if (path === '/api/market/listings' && req.method === 'GET') {
        if (reads.hammering(ip)) return json({ error: TOO_MANY }, 429, cors);

        const auth = authenticate({}, url, cors);
        if ('error' in auth) return auth.error;

        const page = store.browse({
          category: url.searchParams.get('category') ?? undefined,
          limit: Number(url.searchParams.get('limit') ?? 50),
          offset: Number(url.searchParams.get('offset') ?? 0),
        });
        return json({ total: page.total, listings: page.listings.map(store.publicListing) }, 200, cors);
      }

      if (path === '/api/market/history' && req.method === 'GET') {
        if (reads.hammering(ip)) return json({ error: TOO_MANY }, 429, cors);

        const auth = authenticate({}, url, cors);
        if ('error' in auth) return auth.error;

        return json({ history: store.historyFor(auth.account) }, 200, cors);
      }

      if (path === '/api/market/notifications' && req.method === 'GET') {
        if (reads.hammering(ip)) return json({ error: TOO_MANY }, 429, cors);
        const auth = authenticate({}, url, cors);
        if ('error' in auth) return auth.error;
        return json({ count: automaticPayout ? 0 : store.pendingSales(auth.account) }, 200, cors);
      }

      if (path === '/api/market/mine' && req.method === 'GET') {
        if (reads.hammering(ip)) return json({ error: TOO_MANY }, 429, cors);

        const auth = authenticate({}, url, cors);
        if ('error' in auth) return auth.error;

        return json(
          {
            listings: (url.searchParams.get('summary') === '1' ? store.soldBy(auth.account) : store.bySeller(auth.account)).map(store.publicListing),
            balance: store.owed(auth.account),
            automaticPayout,
            wcoin: deps.multipleCurrencies ? await boxes.wcoinBalance?.(auth.account) : undefined,
            currencies: deps.multipleCurrencies ? marketCurrencies : ['zen'],
            offers: url.searchParams.get('summary') === '1' ? [] : offers.bySeller(auth.account, now()).map(offers.publicOffer),
          },
          200,
          cors
        );
      }

      // ---- listing -------------------------------------------------------

      if (path === '/api/market/listings' && req.method === 'POST') {
        if (commits.hammering(ip)) return json({ error: TOO_MANY }, 429, cors);

        const body = await readBody(req);
        const auth = authenticate(body, url, cors);
        if ('error' in auth) return auth.error;
        const refused = await authorizeCommit(body, auth.account, cors);
        if (refused) return refused;

        // The character is the one field the browser supplies that the
        // ticket cannot vouch for. The token names it, and the plugin refuses
        // a token for a character the account is not playing.
        const character = body.character;
        if (typeof character !== 'string' || !NAME_RE.test(character)) {
          return json({ error: 'Log in to a character first.' }, 400, cors);
        }

        const slot = body.lot === undefined ? Number(body.slot) : 0;
        if (body.lot === undefined && (!Number.isInteger(slot) || slot < FIRST_BAG_SLOT || slot > LAST_BAG_SLOT)) {
          return json({ error: 'That item is not in your bag.' }, 400, cors);
        }

        
        const price = Number(body.price);
        const currency = body.currency === undefined ? 'zen' : body.currency;
        if (!isMarketCurrency(currency) || (currency !== 'zen' && !deps.multipleCurrencies)) {
          return json({ error: 'Unsupported market currency.' }, 400, cors);
        }
        const lot = body.lot;
        if (lot !== undefined && (!deps.multipleCurrencies || !validCurrencyLot(lot, currency))) {
          return json({ error: 'Use a different currency and a positive whole quantity.' }, 400, cors);
        }
        const item = lot ? { group: -1, num: lot.currency === 'zen' ? 0 : 1, lotAmount: lot.amount } : body.item as store.Item | undefined;
        const category = lot ? 'misc' : typeof body.category === 'string' ? body.category : 'misc';

        if (!item || typeof item.group !== 'number' || typeof item.num !== 'number' || (!lot && item.group < 0)) {
          return json({ error: 'That item is not one the marketplace can read.' }, 400, cors);
        }
        if (!Number.isInteger(price) || price < 1 || price > maximumPrice(currency)) {
          return json({ error: `Price must be between 1 and ${maximumPrice(currency)}.` }, 400, cors);
        }

        const sellerInventoryId = await boxes.inventoryId?.(auth.account, character);
        if (sellerInventoryId === null) return json({ error: 'Character does not belong to the seller.' }, 400, cors);
        let listing: store.Listing;
        try {
          // The seller is the ticket's account, never the body's.
          listing = store.createPending({
            seller: auth.account,
            sellerCharacter: character,
            sellerInventoryId,
            currency, lot,
            price,
            item,
            category,
            boxId: newBoxId(),
          });
        } catch (e) {
          return json({ error: e instanceof Error ? e.message : 'That listing was refused.' }, 400, cors);
        }

        const token = mint({
          op: 'list', currency, lot,
          listingId: listing.id,
          boxId: listing.boxId,
          slot,
          amount: price,
          fee: listingFee,
          account: auth.account,
          character,
        });
        return json({ listing: store.publicListing(listing), token }, 201, cors);
      }

      // ---- to negotiate (ours) ------------------------------------------
      // Adverts with no price and no escrow: the buyer whispers the seller's
      // character and they trade in game (offers.ts).

      if (path === '/api/market/offers' && req.method === 'GET') {
        if (reads.hammering(ip)) return json({ error: TOO_MANY }, 429, cors);

        const auth = authenticate({}, url, cors);
        if ('error' in auth) return auth.error;

        return json({ offers: offers.browse(now()).map(offers.publicOffer) }, 200, cors);
      }

      if (path === '/api/market/offers' && req.method === 'POST') {
        return json({ error: 'Choose a currency and price to list an item.' }, 405, { ...cors, Allow: 'GET, OPTIONS' });
      }

      const offerRemove = path.match(/^\/api\/market\/offers\/([\w-]+)\/remove$/);
      if (offerRemove && req.method === 'POST') {
        if (commits.hammering(ip)) return json({ error: TOO_MANY }, 429, cors);

        const body = await readBody(req);
        const auth = authenticate(body, url, cors);
        if ('error' in auth) return auth.error;

        if (!offers.remove(offerRemove[1], auth.account)) {
          return json({ error: 'That advert is not yours, or it is already gone.' }, 404, cors);
        }
        return json({ removed: true }, 200, cors);
      }

      const action = path.match(/^\/api\/market\/listings\/([\w-]+)\/(settle|claim|release|cancel)$/);
      if (action && req.method === 'POST') {
        const [, id, verb] = action;
        const body = await readBody(req);
        const auth = authenticate(body, url, cors);
        if ('error' in auth) return auth.error;

        const listing = store.byId(id);
        if (!listing) return json({ error: 'That listing is gone.' }, 404, cors);

        // ---- settle: anyone may ask; it only reads the box -------------
        if (verb === 'settle') {
          if (reads.hammering(ip)) return json({ error: TOO_MANY }, 429, cors);

          const after = await reconcile(id);
          if (!after) return json({ error: 'Listing not found.' }, 404, cors);
          const bytes = itemBytes(body.item);
          if (bytes && listing.state === 'pending' && after.state === 'active') {
            const said = decodeBytes(bytes);
            if (said.group === after.item.group && said.num === after.item.num) {
              store.patchItem(id, { raw: bytes });
            } else {
              console.error(`marketplace: listing ${id}: the posted item bytes are not the box's item; ignored`);
            }
          }
          return json({ listing: store.publicListing(store.byId(id)) }, 200, cors);
        }

        if (commits.hammering(ip)) return json({ error: TOO_MANY }, 429, cors);
        const refused = await authorizeCommit(body, auth.account, cors);
        if (refused) return refused;

        const character = body.character;
        const named = typeof character === 'string' && NAME_RE.test(character);

        // ---- claim: active -> claimed, one winner ----------------------
        if (verb === 'claim') {
          if (!named) return json({ error: 'Log in to a character first.' }, 400, cors);
          if (listing.seller === auth.account) {
            return json({ error: 'That is your own listing.' }, 400, cors);
          }
          if (!listing.itemId) {
            return json({ error: 'That listing is not on sale.' }, 409, cors);
          }
          if ((body.currency ?? 'zen') !== listing.currency) {
            return json({ error: 'Confirm the price in the listed currency.' }, 409, cors);
          }
          if (!store.claim(id, auth.account, character)) {
            return json({ error: 'Somebody else got there first.' }, 409, cors);
          }
          const token = mint({
            op: 'buy', currency: listing.currency, lot: listing.lot,
            listingId: id,
            boxId: listing.boxId,
            itemId: listing.itemId,
            amount: listing.price,
            fee: ['zen', 'wcoinc'].includes(listing.currency) ? commissionOn(listing.price, commissionPercent) : 0,
            account: auth.account,
            character,
          });
          return json({ listing: store.publicListing(store.byId(id)), token }, 200, cors);
        }

        // ---- release: claimed -> active, by the claimant ---------------
        if (verb === 'release') {
          if (listing.state !== 'claimed' || listing.buyer !== auth.account) {
            return json({ error: 'That listing is not yours to release.' }, 409, cors);
          }
          return locked(listing, async () => {
            const current = store.byId(id);
            if (!current || current.state !== 'claimed' || current.buyer !== auth.account) {
              return json({ error: 'Reservation changed.' }, 409, cors);
            }
            const box = await boxOf(current);
            if (!box.item || box.item.id !== listing.itemId) {
              // The box no longer holds the item: the purchase went through,
              // or something else did. The box says which.
              const after = await reconcileWith(current, box);
              return json({ error: 'That purchase already went through.', listing: store.publicListing(after) }, 409, cors);
            }
            store.release(id, auth.account, 'the buyer let it go');
            return json({ listing: store.publicListing(store.byId(id)) }, 200, cors);
          });
        }

        // ---- cancel: pending -> cancelled, active -> returning ---------
        if (!named) return json({ error: 'Log in to a character first.' }, 400, cors);
        if (listing.seller !== auth.account) {
          return json({ error: 'That is not your listing.' }, 403, cors);
        }

        let current = listing;
        if (current.state === 'pending') {
          const box = await boxOf(current);
          if (!box.exists) {
            store.cancelPending(id, auth.account, 'the seller changed their mind');
            return json({ listing: store.publicListing(store.byId(id)), token: null }, 200, cors);
          }
          // The item did go in; carry on as a cancel of an active listing.
          current = await reconcileWith(current, box);
        }

        if (current.state === 'claimed') {
          return json({ error: 'Somebody is buying that right now.' }, 409, cors);
        }
        if (current.state === 'active') {
          if (!store.startReturn(id, auth.account)) {
            return json({ error: 'That listing cannot be cancelled now.' }, 409, cors);
          }
        } else if (current.state === 'returning') {
          // A second cancel token, for a bag that was full the first time.
          store.touchReturn(id, auth.account);
        } else {
          return json({ error: 'That listing cannot be cancelled now.', listing: store.publicListing(current) }, 409, cors);
        }

        const token = mint({
          op: 'cancel', currency: current.currency, lot: current.lot,
          listingId: id,
          boxId: current.boxId,
          itemId: current.itemId ?? undefined,
          amount: 0,
          fee: 0,
          account: auth.account,
          character,
        });
        return json({ listing: store.publicListing(store.byId(id)), token }, 200, cors);
      }

      // ---- collecting ----------------------------------------------------

      if (path === '/api/market/payout' && req.method === 'POST') {
        if (commits.hammering(ip)) return json({ error: TOO_MANY }, 429, cors);

        const body = await readBody(req);
        const auth = authenticate(body, url, cors);
        if ('error' in auth) return auth.error;
        const refused = await authorizeCommit(body, auth.account, cors);
        if (refused) return refused;

        const character = body.character;
        if (typeof character !== 'string' || !NAME_RE.test(character)) {
          return json({ error: 'Log in to a character first.' }, 400, cors);
        }

        const payouts = store.soldBy(auth.account).map(listing => ({
          currency: listing.currency,
          listingId: listing.id,
          amount: listing.proceeds ?? 0,
          token: mint({
            op: 'collect', currency: listing.currency,
            listingId: listing.id,
            boxId: listing.boxId,
            itemId: listing.itemId ?? undefined,
            amount: listing.proceeds ?? 0,
            fee: 0,
            account: auth.account,
            character,
          }),
        }));
        const total = payouts.reduce((sum, p) => sum + (p.currency === 'zen' ? p.amount : 0), 0);
        return json({ payouts, total }, 200, cors);
      }

      if (path === '/api/market/payout/settle' && req.method === 'POST') {
        if (reads.hammering(ip)) return json({ error: TOO_MANY }, 429, cors);

        const body = await readBody(req);
        const auth = authenticate(body, url, cors);
        if ('error' in auth) return auth.error;

        let paid = 0;
        let paidTotal = 0;
        for (const listing of store.soldBy(auth.account)) {
          const after = await reconcile(listing.id);
          if (after?.state === 'paid') {
            paid += 1;
            if (listing.currency === 'zen') paidTotal += listing.proceeds ?? 0;
          }
        }
        const remaining = store.soldBy(auth.account).length;
        return json({ paid, paidTotal, remaining, remainingTotal: store.owed(auth.account) }, 200, cors);
      }

      return json({ error: 'No such route.' }, 404, cors);
    } catch (error) {
      console.error('marketplace: unhandled error', error);
      return json({ error: 'Something went wrong.' }, 500, cors);
    }
  }

  return { fetch, sweep, reconcile };
}
