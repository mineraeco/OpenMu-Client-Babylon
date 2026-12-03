import { beforeEach, describe, expect, test } from 'bun:test';
import { randomUUID } from 'node:crypto';
import { bytesToGuid, readInt64LE } from '../../src/controllers/net/protocols/escrowWire';
import './testDb';
import type { BoxState } from './boxes';
import { db } from './db';
import * as store from './listings';

process.env.MARKETPLACE_TICKET_SECRET ??= 'ticket-secret-for-the-tests';
const { mintTicket } = await import('./identity');
const { createApp, commissionOn } = await import('./app');
const { CLAIM_TTL_MS, PENDING_TTL_MS, RETURN_TTL_MS } = await import('./reconcile');

/**
 * Postgres, as a map. A test puts a box in the state the plugin would have
 * left it in and the routes read it back.
 */
const boxes = new Map<string, BoxState>();
const gone: BoxState = { exists: false, money: 0, item: null };
const holding = (id: string, group = 14, number = 13, level = 0): BoxState => ({
  exists: true,
  money: 0,
  item: { id, group, number, level, durability: 1 },
});
const paid = (money: number): BoxState => ({ exists: true, money, item: null });

/** Who presence says is live; a name missing here is a socket that is gone. */
const live = new Set<string>(['alice', 'bob', 'carol']);

/** The service clock; starts at the real time so the tickets minted from it are live. */
let clock = Date.now();

/** OpenMU's characters by name, with the account each is on (`Alt` is alice's second one). */
const accountOf = new Map([['alice', 'alice'], ['bob', 'bob'], ['carol', 'carol'], ['Alt', 'alice']]);

const dependencies: Parameters<typeof createApp>[0] = {
  multipleCurrencies: true,
  playersOnline: async () => 3,
  shopCatalog: async script => [{ script, id: 7 }],
  boxes: {
    state: async id => boxes.get(id) ?? gone,
    ownsCharacter: async (account, character) => accountOf.get(character) === account,
  },
  secret: new TextEncoder().encode('escrow-secret'),
  listingFee: 100,
  commissionPercent: 5,
  confirmLive: async (_nonce, account) =>
    live.has(account) ? { ok: true } : { ok: false, reason: 'unknown', message: 'gone' },
  now: () => clock,
};
const app = createApp(dependencies);

// Every request comes from a fresh address so the burst limits never trip.
let requests = 0;
const server = { requestIP: () => ({ address: `10.${(requests >> 16) & 0xff}.${(requests >> 8) & 0xff}.${requests++ & 0xff}` }) };

type Answer = {
  error?: string;
  listing: store.Listing;
  token: string | null;
  payouts: { listingId: string; amount: number; token: string }[];
  total: number;
  history: store.HistoryEntry[];
  listings: store.Listing[];
  balance: number;
};

async function call<T = Answer>(method: string, path: string, body?: Record<string, unknown>) {
  const url = new URL(`http://market.test/api/market${path}`);
  if (method === 'GET' && body?.ticket) url.searchParams.set('ticket', String(body.ticket));
  const req = new Request(url, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: method === 'GET' ? undefined : JSON.stringify(body ?? {}),
  });
  const response = await app.fetch(req, server);
  return { status: response.status, body: (await response.json()) as T };
}

test('the public player count exposes just the server total', async () => {
  expect(await call<{ players: number }>('GET', '/players-online')).toEqual({ status: 200, body: { players: 3 } });
});

const as = (account: string) => ({ ticket: mintTicket(account, clock).ticket, session: 'x'.repeat(32), character: account });

/** The token fields the plugin reads, from the hex the route answered with. */
function decodeToken(hexToken: string | null) {
  if (hexToken === null) throw new Error('no token was answered');
  const token = new Uint8Array(Buffer.from(hexToken, 'hex'));
  return {
    op: token[1],
    expiresAt: readInt64LE(token, 2),
    listingId: bytesToGuid(token.subarray(10, 26)),
    boxId: bytesToGuid(token.subarray(26, 42)),
    itemId: bytesToGuid(token.subarray(42, 58)),
    amount: readInt64LE(token, 58),
    fee: readInt64LE(token, 66),
    slot: token[74],
    account: new TextDecoder().decode(token.subarray(76, 76 + token[75])),
  };
}

const anItem = { group: 14, num: 13, lvl: 0 };

async function list(seller = 'alice', price = 1000) {
  const { status, body } = await call('POST', '/listings', { ...as(seller), slot: 20, price, category: 'jewels', item: anItem });
  expect(status).toBe(201);
  return body as { listing: store.Listing; token: string };
}

/** Lists, has the plugin put the item in the box, and settles: on sale. */
async function onSale(seller = 'alice', price = 1000) {
  const { listing } = await list(seller, price);
  boxes.set(listing.boxId, holding(randomUUID()));
  const settled = await call('POST', `/listings/${listing.id}/settle`, { ticket: as(seller).ticket });
  expect(settled.body.listing.state).toBe('active');
  return settled.body.listing as store.Listing;
}

function backdate(id: string, by: number) {
  db.query('UPDATE listings SET updated_at = ? WHERE id = ?').run(clock - by - 1, id);
}

beforeEach(() => {
  db.run('DELETE FROM listings');
  db.run('DELETE FROM offers');
  db.run('DELETE FROM audit');
  boxes.clear();
});

describe('listing', () => {
  test('public listing responses show character names and keep login names private', async () => {
    const { body } = await call('POST', '/listings', { ...as('alice'), character: 'StarElf', slot: 20, price: 12, category: 'jewels', item: anItem });
    const { listing } = body;
    expect(listing.seller).toBe('StarElf');
    boxes.set(listing.boxId, holding(randomUUID()));
    const path = '/listings/' + listing.id;
    await call('POST', path + '/settle', { ticket: as('alice').ticket });
    const visible = await call('GET', '/listings?ticket=' + as('bob').ticket);
    expect(JSON.stringify(visible.body.listings)).not.toContain('alice');
    expect(visible.body.listings[0].sellerCharacter).toBe('StarElf');
    const claimed = await call('POST', path + '/claim', { ...as('bob'), character: 'MoonKnight' });
    expect(claimed.body.listing.buyer).toBe('MoonKnight');
    expect(JSON.stringify(claimed.body.listing)).not.toContain('bob');
  });

  test('creates a pending row with a box and answers with a list token', async () => {
    const { listing, token } = await list('alice', 1000);
    expect(listing).toMatchObject({ state: 'pending', seller: 'alice', price: 1000, itemId: null, proceeds: null });
    expect(listing.boxId).toMatch(/^[0-9a-f-]{36}$/);
    expect(token).toMatch(/^[0-9a-f]+$/);
    expect(decodeToken(token)).toMatchObject({
      op: 1,
      listingId: listing.id,
      boxId: listing.boxId,
      itemId: '00000000-0000-0000-0000-000000000000',
      amount: 1000,
      fee: 100,
      slot: 20,
      account: 'alice',
    });
  });

  test('refuses a slot outside the bag and a price outside the range', async () => {
    for (const slot of [0, 11, 204, 'x']) {
      const { status } = await call('POST', '/listings', { ...as('alice'), slot, price: 10, item: anItem });
      expect(status).toBe(400);
    }
    for (const price of [0, -5, 2_000_000_001, 1.5]) {
      const { status } = await call('POST', '/listings', { ...as('alice'), slot: 20, price, item: anItem });
      expect(status).toBe(400);
    }
  });

  test('refuses a ticket whose socket is no longer live', async () => {
    const { status } = await call('POST', '/listings', { ...as('mallory'), slot: 20, price: 10, item: anItem });
    expect(status).toBe(403);
  });

  test('settle puts it on sale once the box holds the item, records the item and keeps the bytes', async () => {
    const { listing } = await list();
    const itemId = randomUUID();
    boxes.set(listing.boxId, holding(itemId));
    const bytes = [13, 0, 255, 0, 0, 0xe0, 0, 0, 0, 0, 0, 0];
    const { status, body } = await call('POST', `/listings/${listing.id}/settle`, { ticket: as('bob').ticket, item: bytes });
    expect(status).toBe(200);
    expect(body.listing).toMatchObject({ state: 'active', itemId });
    expect(body.listing.item.raw).toEqual(bytes);
    expect((await call('GET', '/listings', as('bob'))).body.total).toBe(1);
  });

  test('settle before the box exists leaves it pending', async () => {
    const { listing } = await list();
    const { body } = await call('POST', `/listings/${listing.id}/settle`, { ticket: as('alice').ticket });
    expect(body.listing.state).toBe('pending');
  });

  test('a catalogue entry that disagrees with the box is corrected from the box', async () => {
    const { listing } = await list();
    boxes.set(listing.boxId, holding(randomUUID(), 12, 7, 3));
    const { body } = await call('POST', `/listings/${listing.id}/settle`, { ticket: as('alice').ticket });
    expect(body.listing.item).toMatchObject({ group: 12, num: 7, lvl: 3 });
  });
});

describe('buying', () => {
  test('claim reserves it for one buyer and answers with a buy token carrying the commission', async () => {
    const listing = await onSale('alice', 1000);
    const { status, body } = await call('POST', `/listings/${listing.id}/claim`, as('bob'));
    expect(status).toBe(200);
    expect(body.listing).toMatchObject({ state: 'claimed', buyer: 'bob' });
    expect(decodeToken(body.token)).toMatchObject({
      op: 3,
      listingId: listing.id,
      boxId: listing.boxId,
      itemId: listing.itemId,
      amount: 1000,
      fee: commissionOn(1000, 5),
      account: 'bob',
    });
    expect(commissionOn(1000, 5)).toBe(50);
  });

  test('the second buyer is told somebody got there first', async () => {
    const listing = await onSale();
    await call('POST', `/listings/${listing.id}/claim`, as('bob'));
    const { status } = await call('POST', `/listings/${listing.id}/claim`, as('carol'));
    expect(status).toBe(409);
  });

  test('a seller cannot buy their own listing', async () => {
    const listing = await onSale('alice');
    const { status } = await call('POST', `/listings/${listing.id}/claim`, as('alice'));
    expect(status).toBe(400);
  });

  test('settle after the purchase marks it sold with the box money as proceeds', async () => {
    const listing = await onSale('alice', 1000);
    await call('POST', `/listings/${listing.id}/claim`, as('bob'));
    boxes.set(listing.boxId, paid(950));
    const { body } = await call('POST', `/listings/${listing.id}/settle`, { ticket: as('bob').ticket });
    expect(body.listing).toMatchObject({ state: 'sold', proceeds: 950, buyer: 'bob' });
    expect((await call('GET', '/mine', as('alice'))).body.balance).toBe(950);
  });

  test('release puts it back on sale at once, only for the claimant, only while the box holds it', async () => {
    const listing = await onSale();
    await call('POST', `/listings/${listing.id}/claim`, as('bob'));

    expect((await call('POST', `/listings/${listing.id}/release`, as('carol'))).status).toBe(409);

    const released = await call('POST', `/listings/${listing.id}/release`, as('bob'));
    expect(released.status).toBe(200);
    expect(released.body.listing).toMatchObject({ state: 'active', buyer: null });
  });

  test('release after the money arrived reports the sale instead', async () => {
    const listing = await onSale();
    await call('POST', `/listings/${listing.id}/claim`, as('bob'));
    boxes.set(listing.boxId, paid(950));
    const { status, body } = await call('POST', `/listings/${listing.id}/release`, as('bob'));
    expect(status).toBe(409);
    expect(body.listing.state).toBe('sold');
  });
});

describe('cancelling', () => {
  test('a pending listing with no box is dropped without a token', async () => {
    const { listing } = await list();
    const { status, body } = await call('POST', `/listings/${listing.id}/cancel`, as('alice'));
    expect(status).toBe(200);
    expect(body).toMatchObject({ token: null });
    expect(body.listing.state).toBe('cancelled');
  });

  test('an active listing goes to returning with a cancel token for the item', async () => {
    const listing = await onSale();
    const { status, body } = await call('POST', `/listings/${listing.id}/cancel`, as('alice'));
    expect(status).toBe(200);
    expect(body.listing.state).toBe('returning');
    expect(decodeToken(body.token)).toMatchObject({ op: 2, itemId: listing.itemId, boxId: listing.boxId, amount: 0, fee: 0 });
  });

  test('a pending listing whose item did go in is cancelled like an active one', async () => {
    const { listing } = await list();
    const itemId = randomUUID();
    boxes.set(listing.boxId, holding(itemId));
    const { body } = await call('POST', `/listings/${listing.id}/cancel`, as('alice'));
    expect(body.listing.state).toBe('returning');
    expect(decodeToken(body.token).itemId).toBe(itemId);
  });

  test('a claimed listing cannot be cancelled, nor somebody else\'s', async () => {
    const listing = await onSale('alice');
    expect((await call('POST', `/listings/${listing.id}/cancel`, as('bob'))).status).toBe(403);
    await call('POST', `/listings/${listing.id}/claim`, as('bob'));
    expect((await call('POST', `/listings/${listing.id}/cancel`, as('alice'))).status).toBe(409);
  });

  test('settle after the return marks it cancelled once the box is gone', async () => {
    const listing = await onSale();
    await call('POST', `/listings/${listing.id}/cancel`, as('alice'));
    boxes.delete(listing.boxId);
    const { body } = await call('POST', `/listings/${listing.id}/settle`, { ticket: as('alice').ticket });
    expect(body.listing.state).toBe('cancelled');
  });
});

describe('collecting', () => {
  async function sold(seller: string, price: number) {
    const listing = await onSale(seller, price);
    await call('POST', `/listings/${listing.id}/claim`, as('bob'));
    boxes.set(listing.boxId, paid(price - commissionOn(price, 5)));
    await call('POST', `/listings/${listing.id}/settle`, { ticket: as('bob').ticket });
    return listing;
  }

  test('payout mints one collect token per sold listing and sums them', async () => {
    const first = await sold('alice', 1000);
    const second = await sold('alice', 2000);
    await onSale('alice', 3000);
    const { status, body } = await call('POST', '/payout', as('alice'));
    expect(status).toBe(200);
    expect(body.total).toBe(950 + 1900);
    expect(body.payouts.map((p: { listingId: string; amount: number }) => [p.listingId, p.amount])).toEqual([
      [first.id, 950],
      [second.id, 1900],
    ]);
    expect(decodeToken(body.payouts[0].token)).toMatchObject({ op: 4, boxId: first.boxId, amount: 950, account: 'alice' });
  });

  test('nothing to collect is an empty list, not an error', async () => {
    const { status, body } = await call<{ payouts: unknown[]; total: number }>('POST', '/payout', as('alice'));
    expect(status).toBe(200);
    expect(body).toEqual({ payouts: [], total: 0 });
  });

  test('payout settle marks the collected ones paid and counts what is left', async () => {
    const first = await sold('alice', 1000);
    await sold('alice', 2000);
    boxes.delete(first.boxId);
    const { body } = await call<Record<string, number>>('POST', '/payout/settle', { ticket: as('alice').ticket });
    expect(body).toEqual({ paid: 1, paidTotal: 950, remaining: 1, remainingTotal: 1900 });
    expect(store.byId(first.id)!.state).toBe('paid');
  });
});

describe('the sweep', () => {
  test('drops a pending listing nobody ever sent the token for', async () => {
    const { listing } = await list();
    backdate(listing.id, PENDING_TTL_MS);
    expect(await app.sweep()).toBe(1);
    expect(store.byId(listing.id)!.state).toBe('cancelled');
  });

  test('activates a pending listing whose seller never reported back', async () => {
    const { listing } = await list();
    const itemId = randomUUID();
    boxes.set(listing.boxId, holding(itemId));
    backdate(listing.id, PENDING_TTL_MS);
    await app.sweep();
    expect(store.byId(listing.id)).toMatchObject({ state: 'active', itemId });
  });

  test('releases a claim the buyer never used, and settles one they did', async () => {
    const forgotten = await onSale('alice');
    await call('POST', `/listings/${forgotten.id}/claim`, as('bob'));
    backdate(forgotten.id, CLAIM_TTL_MS);

    const bought = await onSale('alice');
    await call('POST', `/listings/${bought.id}/claim`, as('carol'));
    boxes.set(bought.boxId, paid(950));
    backdate(bought.id, CLAIM_TTL_MS);

    expect(await app.sweep()).toBe(2);
    expect(store.byId(forgotten.id)).toMatchObject({ state: 'active', buyer: null });
    expect(store.byId(bought.id)).toMatchObject({ state: 'sold', proceeds: 950 });
  });

  test('puts a return the seller never finished back on sale, and closes one they did', async () => {
    const kept = await onSale('alice');
    await call('POST', `/listings/${kept.id}/cancel`, as('alice'));
    backdate(kept.id, RETURN_TTL_MS);

    const taken = await onSale('alice');
    await call('POST', `/listings/${taken.id}/cancel`, as('alice'));
    boxes.delete(taken.boxId);
    backdate(taken.id, RETURN_TTL_MS);

    await app.sweep();
    expect(store.byId(kept.id)!.state).toBe('active');
    expect(store.byId(taken.id)!.state).toBe('cancelled');
  });

  test('marks a sold listing paid once its box is gone', async () => {
    const listing = await onSale('alice');
    await call('POST', `/listings/${listing.id}/claim`, as('bob'));
    boxes.set(listing.boxId, paid(950));
    backdate(listing.id, CLAIM_TTL_MS);
    await app.sweep();
    expect(store.byId(listing.id)!.state).toBe('sold');
    boxes.delete(listing.boxId);
    await app.sweep();
    expect(store.byId(listing.id)!.state).toBe('paid');
  });

  test('leaves fresh rows alone', async () => {
    const { listing } = await list();
    const claimed = await onSale('bob');
    await call('POST', `/listings/${claimed.id}/claim`, as('carol'));
    expect(await app.sweep()).toBe(0);
    expect(store.byId(listing.id)!.state).toBe('pending');
    expect(store.byId(claimed.id)!.state).toBe('claimed');
  });
});

describe('reading', () => {
  test('history has no bots in it and mine lists what is not finished', async () => {
    const listing = await onSale('alice', 1000);
    await call('POST', `/listings/${listing.id}/claim`, as('bob'));
    const { body } = await call('GET', '/history', as('bob'));
    expect(body.history[0]).toMatchObject({ kind: 'purchase', status: 'pending' });
    expect(body.history[0]).not.toHaveProperty('bot');

    const mine = await call('GET', '/mine', as('alice'));
    expect(mine.body.listings.map((l: store.Listing) => l.state)).toEqual(['claimed']);
  });

  test('the token expiry follows the service clock', async () => {
    clock += 60_000;
    const { token } = await list();
    expect(decodeToken(token).expiresAt).toBeGreaterThan(Math.floor(clock / 1000));
  });
});

/**
 * The stub above answers on the account alone, so the rest of the file can
 * stay short. Presence does not: it knows nonces, and a body that forgot to
 * carry the page's nonce names nobody. This builds an app with a stub that
 * behaves that way, because a client that drops the nonce still holds a
 * perfectly good ticket and would otherwise look authorised.
 */
describe('a commit body without the page session', () => {
  const strict = createApp({
    boxes: { state: async id => boxes.get(id) ?? gone, ownsCharacter: async () => true },
    secret: new TextEncoder().encode('escrow-secret'),
    listingFee: 100,
    commissionPercent: 5,
    confirmLive: async (nonce, account) =>
      typeof nonce === 'string' && /^[0-9a-f]{32}$/.test(nonce) && live.has(account)
        ? { ok: true }
        : { ok: false, reason: 'malformed', message: 'That session is not one the marketplace recognises.' },
    now: () => clock,
  });

  async function post(path: string, body: Record<string, unknown>) {
    const req = new Request(`http://market.test/api/market${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const response = await strict.fetch(req, server);
    return { status: response.status, body: (await response.json()) as { error?: string } };
  }

  const ticketOnly = (account: string) => ({ ticket: mintTicket(account, clock).ticket, character: account });
  /** What the window sends: the ticket, the character, and the nonce on its game socket. */
  const withSession = (account: string) => ({ ...ticketOnly(account), session: 'a'.repeat(32) });

  test('is refused where a body with it is taken', async () => {
    const item = { ...anItem };
    const without = await post('/listings', { ...ticketOnly('alice'), slot: 20, price: 1000, category: 'jewels', item });
    expect(without.status).toBe(403);
    expect(without.body.error).toContain('session');

    const with_ = await post('/listings', { ...withSession('alice'), slot: 20, price: 1000, category: 'jewels', item });
    expect(with_.status).toBe(201);
  });

  test('is refused on a payout too', async () => {
    expect((await post('/payout', ticketOnly('alice'))).status).toBe(403);
    expect((await post('/payout', withSession('alice'))).status).toBe(200);
  });
});

// Items up to negotiate (ours): no price, no escrow, the buyer whispers the seller's character.
describe('fixed-price sales', () => {
  test('refuses new negotiation adverts and lets the owner remove a legacy advert', async () => {
    const post = await call('POST', '/offers', { ...as('alice'), slot: 20, item: anItem });
    expect(post.status).toBe(405);
    const id = randomUUID();
    db.query(`INSERT INTO offers (id, seller, seller_char, slot, item_group, item_number, item_json,
      category, note, created_at, expires_at) VALUES (?, 'alice', 'Alt', 20, 14, 13, ?, 'jewels', '', ?, ?)`)
      .run(id, JSON.stringify(anItem), clock, clock + 86400000);
    const existing = await call<{ offers: { id: string }[] }>('GET', '/offers', as('bob'));
    expect(existing.body.offers.map(o => o.id)).toContain(id);
    expect((await call('POST', `/offers/${id}/remove`, as('bob'))).status).toBe(404);
    expect((await call('POST', `/offers/${id}/remove`, as('alice'))).status).toBe(200);
  });

  test.each([
    ['bless', 14, 13, 30], ['soul', 14, 14, 31], ['chaos', 12, 15, 141],
    ['life', 14, 16, 136], ['creation', 14, 22, 137],
  ] as const)('requires another currency for single and bundled %s', async (currency, group, num, bundle) => {
    const items = [{ group, num }, ...[0, 1, 2].map(lvl => ({ group: 12, num: bundle, lvl }))];
    for (const item of items) {
      const payload = { ...as('alice'), slot: 12, price: 1, item };
      expect((await call('POST', '/listings', { ...payload, currency })).status).toBe(400);
      expect((await call('POST', '/listings', { ...payload, currency: currency === 'bless' ? 'soul' : 'bless' })).status).toBe(201);
    }
  });
});

test('manual settlement only issues a payment when the seller claims it', async () => {
  const listing = await onSale();
  await call('POST', `/listings/${listing.id}/claim`, as('bob'));
  boxes.set(listing.boxId, paid(950));
  await app.sweep();
  const queue = await app.fetch(new Request('http://market.test/internal/market/payouts', {
    headers: { Authorization: 'Bearer escrow-secret' },
  }), server);
  expect(await queue.json()).toEqual([]);
  expect((await call<{ count: number }>('GET', '/notifications', as('alice'))).body).toEqual({ count: 1 });
  expect((await call<{ count: number }>('GET', '/notifications', as('bob'))).body).toEqual({ count: 0 });
  expect(store.byId(listing.id)?.state).toBe('sold');
  expect((await call('POST', '/payout', as('alice'))).body.payouts).toHaveLength(1);
});

describe('automatic settlement', () => {
  test('two buyers race, a refused purchase returns, and a lost reply still schedules exactly one payout', async () => {
    const listing = await onSale();
    const claim = (buyer: string) => call('POST', `/listings/${listing.id}/claim`, as(buyer));
    const attempts = await Promise.all([claim('bob'), claim('carol')]);
    expect(attempts.map(r => r.status).sort()).toEqual([200, 409]);
    const winner = attempts[0].status === 200 ? 'bob' : 'carol';
    const retry = winner === 'bob' ? 'carol' : 'bob';
    await call('POST', `/listings/${listing.id}/release`, as(winner));
    expect((await claim(retry)).status).toBe(200);
    boxes.set(listing.boxId, paid(950));
    await app.sweep();
    expect(store.byId(listing.id)).toMatchObject({ state: 'sold', buyer: retry, proceeds: 950 });
    const automatic = createApp({ ...dependencies, automaticPayout: true });
    const queue = () => automatic.fetch(new Request('http://market.test/internal/market/payouts', {
      headers: { Authorization: 'Bearer escrow-secret' },
    }), server);
    const queued = await queue();
    expect(queued.status).toBe(200);
    expect(await queued.json()).toEqual([expect.objectContaining({ boxId: listing.boxId, amount: 950, account: 'alice', character: 'alice' })]);
    expect((await claim(winner)).status).toBe(409);
    boxes.delete(listing.boxId);
    await app.sweep();
    expect(await (await queue()).json()).toEqual([]);
    expect(store.byId(listing.id)?.state).toBe('paid');
  });
});

test('the game worker sees only the current reservation and the box supplies Excellent options', async () => {
  const { listing } = await list();
  const original = holding(randomUUID());
  if (!original.item) throw new Error('fixture must hold an item');
  original.item.excellentFlags = 32;
  boxes.set(listing.boxId, original);
  await app.reconcile(listing.id);
  expect(store.byId(listing.id)?.item).toMatchObject({ excellentFlags: 32, isExcellent: true });
  const uri = `http://market.test/internal/market/operation/${listing.id}`;
  expect((await app.fetch(new Request(uri), server)).status).toBe(403);
  await call('POST', `/listings/${listing.id}/claim`, as('bob'));
  await call('POST', `/listings/${listing.id}/release`, as('bob'));
  await call('POST', `/listings/${listing.id}/claim`, as('carol'));
  const check = await app.fetch(new Request(uri, { headers: { Authorization: 'Bearer escrow-secret' } }), server);
  expect(await check.json()).toEqual({ state: 'claimed', boxId: listing.boxId, account: 'carol', character: 'carol' });
});

test('reads the native shop catalogue for the requested script and rejects malformed versions', async () => {
  const catalog = await call<{ script: number[]; id: number }[]>('GET', '/shop-catalog?script=512.2012.084');
  expect(catalog.status).toBe(200);
  expect(catalog.body).toEqual([{ script: [512, 2012, 84], id: 7 }]);
  expect((await call('GET', '/shop-catalog?script=other')).status).toBe(400);
});

test('the signed price, history and confirmed publication keep the selected currency across retries', async () => {
  const payload = { ...as('alice'), slot: 20, price: 3, category: 'weapons', item: { group: 0, num: 1, lvl: 3 } };
  expect((await call('POST', '/listings', { ...payload, currency: 'unknown' })).status).toBe(400);
  for (const currency of ['zen', 'wcoinc', 'bless', 'soul', 'chaos', 'life', 'creation'] as const) {
    const { body, status } = await call('POST', '/listings', { ...payload, currency });
    expect(status).toBe(201);
    const { id, boxId } = body.listing;
    expect(body.listing.currency).toBe(currency);
    expect(store.announcements().some(x => x.id === id)).toBe(false);
    boxes.set(boxId, holding(randomUUID(), 0, 1, 3));
    await app.reconcile(id);
    await app.reconcile(id);
    expect(store.announcements().filter(x => x.id === id)).toMatchObject([{ seller: 'alice', itemGroup: 0, itemNumber: 1, level: 3, price: 3, currency, boxId, slot: null }]);
    store.acknowledgeAnnouncement(id);
    if (currency !== 'zen') expect((await call('POST', `/listings/${id}/claim`, as('bob'))).status).toBe(409);
    const claim = await call('POST', `/listings/${id}/claim`, { ...as('bob'), currency });
    expect(claim.status).toBe(200);
    const bytes = Buffer.from(claim.body.token!, 'hex');
    expect(bytes[0]).toBe(currency === 'zen' ? 1 : 2);
    expect((await call('POST', `/listings/${id}/claim`, { ...as('carol'), currency })).status).toBe(409);
    expect(store.historyFor('bob').find(r => r.id === id)?.currency).toBe(currency);
    boxes.set(boxId, paid(3));
    await app.reconcile(id);
    const first = await call('POST', '/payout', as('alice'));
    const repeat = await call('POST', '/payout', as('alice'));
    expect(first.body.payouts).toMatchObject([{ listingId: id, currency, amount: 3 }]);
    expect(repeat.body.payouts).toMatchObject([{ listingId: id, currency, amount: 3 }]);
    expect(first.body.total).toBe(currency === 'zen' ? 3 : 0);
    boxes.delete(boxId);
    await call('POST', '/payout/settle', as('alice'));
    expect((await call('POST', '/payout', as('alice'))).body.payouts).toEqual([]);
    expect(store.announcements().some(x => x.id === id)).toBe(false);
  }
});

test('the game records the actual item before publication and a fast sale keeps the same link', async () => {
  const created = await call('POST', '/listings', { ...as('alice'), slot: 20, price: 3, category: 'jewels', item: anItem });
  const { id, boxId } = created.body.listing;
  const link = 'AAECAwQFBgcICQoL';
  const save = (value: string, bearer: string) => app.fetch(new Request('http://market.test/internal/market/item-link/' + id, {
    method: 'PUT', headers: { Authorization: 'Bearer ' + bearer }, body: JSON.stringify({ link: value }),
  }), server);
  expect((await save(link, 'player')).status).toBe(403);
  expect((await save('bad', 'escrow-secret')).status).toBe(400);
  expect((await save(link, 'escrow-secret')).status).toBe(200);
  boxes.set(boxId, holding(randomUUID(), 0, 1, 3));
  await app.reconcile(id);
  await call('POST', '/listings/' + id + '/claim', as('bob'));
  boxes.set(boxId, paid(3));
  await app.reconcile(id);
  expect((await save('AAAAAAAAAAAAAAAA', 'escrow-secret')).status).toBe(409);
  expect(store.announcements().find(row => row.id === id)?.itemLink).toBe(link);
});

test('escrows wallet lots until sold or refunded and rejects self-denominated prices', async () => {
  for (const currency of ['zen', 'wcoinc'] as const) {
    const lot = { currency, amount: 10000 };
    const request = { ...as('alice'), lot, price: 4 };
    expect((await call('POST', '/listings', { ...request, currency })).status).toBe(400);
    expect((await call('POST', '/listings', { ...request, lot: { ...lot, amount: -1 }, currency: 'bless' })).status).toBe(400);
    const created = await call('POST', '/listings', { ...request, currency: 'bless' });
    expect(created.status).toBe(201);
    const { id, boxId } = created.body.listing;
    expect(Buffer.from(created.body.token!, 'hex')[0]).toBe(3);
    boxes.set(boxId, paid(-lot.amount));
    await app.reconcile(id);
    expect(store.byId(id)).toMatchObject({ state: 'active', lot, itemId: boxId });
    const buyer = await call('POST', '/listings/' + id + '/claim', { ...as('bob'), currency: 'bless' });
    expect(buyer.status).toBe(200);
    expect((await call('POST', '/listings/' + id + '/claim', { ...as('carol'), currency: 'bless' })).status).toBe(409);
    boxes.set(boxId, paid(4));
    await app.reconcile(id);
    expect(store.byId(id)).toMatchObject({ state: 'sold', proceeds: 4 });
    const other = await call('POST', '/listings', { ...request, currency: 'soul' });
    boxes.set(other.body.listing.boxId, paid(-lot.amount));
    const cancel = await call('POST', '/listings/' + other.body.listing.id + '/cancel', as('alice'));
    expect(cancel.status).toBe(200);
    expect(Buffer.from(cancel.body.token!, 'hex')[0]).toBe(3);
    boxes.delete(other.body.listing.boxId);
    await app.reconcile(other.body.listing.id);
    expect(store.byId(other.body.listing.id)?.state).toBe('cancelled');
  }
});

test('browse and my listings deliver thirty at a time with account-scoped ownership', async () => {
  for (let i = 0; i < 33; i++) await onSale(i === 32 ? 'bob' : 'alice', 1000 + i);
  await list('bob');
  const page = (path: string) => call<{ rows: { id: string; mine: boolean; price: number }[]; nextCursor: string; counts: Record<string, number> }>(
    'GET', '/feed?' + path, as('alice'));
  const first = await page('tab=browse&sort=price-asc');
  expect(first.status).toBe(200);
  expect(first.body.rows).toHaveLength(30);
  const next = await page('tab=browse&sort=price-asc&offset=30');
  expect(next.body.rows.map(row => row.price)).toEqual([1030, 1031, 1032]);
  expect(new Set([...first.body.rows, ...next.body.rows].map(r => r.id)).size).toBe(33);
  expect(next.body.rows[2].mine).toBe(false);
  expect((await page('tab=mine&offset=30')).body.rows).toHaveLength(2);
  expect(first.body.counts.jewels).toBe(33);
  // A cheaper listing inserted before the cursor must not repeat the last item on the next page.
  await onSale('alice', 100);
  const after = encodeURIComponent(first.body.nextCursor);
  const continued = await page('tab=browse&sort=price-asc&after=' + after);
  expect(continued.body.rows.map(row => row.id)).toEqual(next.body.rows.map(row => row.id));
});
