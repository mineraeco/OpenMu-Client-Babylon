import { autorun, observable } from 'mobx';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ApiListing, ApiOffer, Payout } from './api';
import { MarketError } from './api';
import { displayName } from './categories';
import type { EscrowResult, EscrowStatusName } from '../../controllers/net/protocols/escrowWire';
import { t } from '../../i18n';
import { MarketplaceStore, escrowStatusText, formatZen, type MarketApi } from './state';

/**
 * The three-step commits, against a scripted service and a scripted game
 * server: what the store asks for, in which order, and what it tells the
 * player at the end. No packets and no store are involved; `gameBridge.ts`
 * owns those.
 */

const ID = '11111111-2222-3333-4444-555555555555';
const OTHER = '66666666-7777-8888-9999-aaaaaaaaaaaa';

const item = { group: 14, num: 13 } as ApiListing['item'];

const listing = (state: ApiListing['state'], id = ID): ApiListing => ({
  id,
  seller: 'alice',
  price: 1000,
  item,
  category: 'jewels',
  state,
  buyer: null,
  listedAt: 1,
});

const advert = (id: string, seller: string): ApiOffer => ({
  id,
  sellerCharacter: seller,
  item,
  category: 'jewels',
  note: '',
  listedAt: 2,
  expiresAt: 9,
});

const result = (
  op: EscrowResult['op'],
  status: EscrowStatusName,
  extra: Partial<EscrowResult> = {}
): EscrowResult => ({ op, status, listingId: ID, boxId: OTHER, amount: 0, item: null, ...extra });

function scriptedApi() {
  const api = {
    browse: vi.fn(async () => ({ total: 1, listings: [listing('active', OTHER)] })),
    mine: vi.fn(async () => ({ listings: [] as ApiListing[], balance: 0 })),
    history: vi.fn(async () => ({ history: [] })),
    list: vi.fn(async () => ({ listing: listing('pending'), token: 'aa' })),
    settle: vi.fn(async () => ({ listing: listing('active') })),
    claim: vi.fn(async () => ({ listing: listing('claimed'), token: 'bb' })),
    release: vi.fn(async () => ({ listing: listing('active') })),
    cancel: vi.fn(async () => ({ listing: listing('returning'), token: 'cc' as string | null })),
    payout: vi.fn(async () => ({ payouts: [] as Payout[], total: 0 })),
    settlePayout: vi.fn(async () => ({ paid: 0, remaining: 0 })),
    offers: vi.fn(async () => ({ offers: [] as ApiOffer[] })),
    removeOffer: vi.fn(async () => ({ removed: true })),
  };
  return api as typeof api & MarketApi;
}

function scriptedBridge(...answers: (EscrowResult | Error)[]) {
  const send = vi.fn(async () => {
    const next = answers.shift();
    if (!next) throw new Error('bridge: nothing scripted');
    if (next instanceof Error) throw next;
    return next;
  });
  return { send };
}

let store: MarketplaceStore;
let api: ReturnType<typeof scriptedApi>;

beforeEach(() => {
  store = new MarketplaceStore();
  api = scriptedApi();
  store.attach({ api });
  // Fixtures may have been seeded by a dev build; the tests want the service's word.
  store.listings = [];
  store.mode = 'live';
  store.syncFromGame(5000, [{ item, slot: 20 }], 'Tester');
});

it('values loose jewels and their matching Lahap bundles for the wallet and buying filter', () => {
  store.syncFromGame(0, [
    { item, slot: 12 },
    { item: { group: 12, num: 30, lvl: 0 }, slot: 13 },
    { item: { group: 12, num: 30, lvl: 2 }, slot: 14 },
    { item: { group: 12, num: 31, lvl: 1 }, slot: 15 },
  ]);
  expect(store.currencyBalance('bless')).toBe(41);
  expect(store.currencyBalance('soul')).toBe(20);
  expect(store.currencyBalance('chaos')).toBe(0);
});

describe('listing an item', () => {
  it('previews a bag slot before selecting it and clears the preview when leaving Sell', () => {
    store.setTab('sell');
    store.hover(20, 30, 40);
    expect(store.hoveredItem).toEqual(item);
    expect(store.sellPick).toBeNull();
    store.unhover(20);
    expect(store.hoveredItem).toBeNull();
    store.hover(20, 50, 60);
    store.setTab('browse');
    expect(store.hoveredItem).toBeNull();
  });

  it.each(['close', 'toggle'] as const)('discards the sale draft on %s', method => {
    store.open = true;
    store.pickForSale(0);
    store.setSellPrice('500');
    store[method]();
    expect(store.sellPick).toBeNull();
    expect(store.sellPrice).toBe('');
  });

  it('only resyncs the bag when the game updates it, including while pricing an item', () => {
    const bag = observable.box([{ item, slot: 20 }]);
    let runs = 0;
    const stop = autorun(() => {
      const entries = bag.get();
      if (++runs < 5) store.syncFromGame(5000, entries);
    });
    try {
      store.pickForSale(0);
      bag.set([{ item, slot: 20 }, { item, slot: 21 }]);
      expect(store.sellPick).toBe(0);
      expect(runs).toBe(2);
    } finally {
      stop();
    }
  });

  it('keeps selection on the same bag slot when an earlier item disappears', () => {
    store.syncFromGame(5000, [{ item, slot: 15 }, { item, slot: 20 }]);
    store.pickForSale(1);
    store.syncFromGame(5000, [{ item, slot: 20 }]);
    expect(store.sellPick).toBe(0);
    store.syncFromGame(5000, [{ item, slot: 15 }]);
    expect(store.sellPick).toBeNull();
  });

  it('chooses another price currency when switching from gear to that jewel', async () => {
    store.currencies = ['zen', 'soul', 'bless'];
    store.syncFromGame(5000, [{ slot: 12, item: { group: 0, num: 1 } }, { slot: 13, item }]);
    store.pickForSale(0);
    store.setSellCurrency('bless');
    store.pickForSale(1);
    expect(store.sellCurrency).toBe('zen');
    store.sellCurrency = 'bless';
    store.setSellPrice('2');
    await store.listForSale();
    expect(api.list).not.toHaveBeenCalled();
  });

  it('compares wallet lots in their own denomination, including other asking currencies', () => {
    const zen = { group: -1, num: 0, lotAmount: 2000 };
    const coin = { ...zen, num: 1 };
    const base = { seller: 'Trader', listedAt: 1, item: zen, median: 0, category: 'misc' as const };
    store.listings = [
      { ...base, id: 'small', item: { ...zen, lotAmount: 1000 }, price: 2, currency: 'soul' },
      { ...base, id: 'full', price: 3, currency: 'soul' },
      { ...base, id: 'other', price: 1, currency: 'wcoinc' },
      { ...base, id: 'coins', item: coin, price: 4, currency: 'soul' },
      { ...base, id: 'sold', price: 1, state: 'sold' },
    ];
    store.setSellCurrency('soul');
    expect(store.comparableFor(zen).map(l => l.id)).toEqual(['full', 'small', 'other']);
    expect(store.comparableFor(coin).map(l => l.id)).toEqual(['coins']);
  });

  it('asks, relays the token, settles with the item bytes, and moves to My Listings', async () => {
    const bytes = new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    const bridge = scriptedBridge(result('list', 'ok', { item: bytes }));
    store.attach({ bridge });
    store.pickForSale(0);
    store.setSellPrice('2500');

    await store.listForSale();

    expect(api.list).toHaveBeenCalledWith({
      character: 'Tester',
      slot: 20,
      price: 2500,
      currency: 'zen',
      category: 'jewels',
      item,
    });
    expect(bridge.send).toHaveBeenCalledWith('aa', ID);
    expect(api.settle).toHaveBeenCalledWith(ID, Array.from(bytes));
    expect(store.tab).toBe('mine');
    expect(store.sellPick).toBeNull();
    expect(store.flash).toBe(t('marketplace.listedFlash', { name: displayName(item) }));
    expect(api.browse).toHaveBeenCalled();
  });

  it('settles even when the game server refused, and says why', async () => {
    store.attach({ bridge: scriptedBridge(result('list', 'notTradable')) });
    store.pickForSale(0);
    store.setSellPrice('10');

    await store.listForSale();

    expect(api.settle).toHaveBeenCalledWith(ID, undefined);
    expect(api.cancel).toHaveBeenCalledWith(ID, expect.any(String));
    expect(store.tab).toBe('browse');
    expect(store.flash).toBe(escrowStatusText('notTradable'));
  });

  it('reports a game that does not answer without settling', async () => {
    store.attach({ bridge: scriptedBridge(new Error('The game did not answer.')) });
    store.pickForSale(0);
    store.setSellPrice('10');

    await store.listForSale();

    expect(api.settle).not.toHaveBeenCalled();
    expect(store.flash).toBe('The game did not answer.');
    expect(store.busy).toBe(false);
  });
});

describe('buying', () => {
  const onSale = () => {
    store.listings = [{ id: ID, item, category: 'jewels', seller: 'alice', price: 1000, listedAt: 1, median: 1000, state: 'active' }];
    store.askBuy(store.listings[0]);
  };

  it('claims, relays, settles', async () => {
    onSale();
    const bridge = scriptedBridge(result('buy', 'ok', { amount: 1000 }));
    store.attach({ bridge });

    await store.confirmBuy();

    expect(api.claim).toHaveBeenCalledWith(ID, 'Tester', 'zen');
    expect(bridge.send).toHaveBeenCalledWith('bb', ID);
    expect(api.settle).toHaveBeenCalledWith(ID, undefined);
    expect(api.release).not.toHaveBeenCalled();
    expect(store.flash).toBe(t('marketplace.bought', { name: displayName(item) }));
  });

  it('gives the claim back when the game server refuses', async () => {
    onSale();
    store.attach({ bridge: scriptedBridge(result('buy', 'noRoom')) });

    await store.confirmBuy();

    expect(api.settle).toHaveBeenCalledWith(ID, undefined);
    expect(api.release).toHaveBeenCalledWith(ID);
    expect(store.flash).toBe(escrowStatusText('noRoom'));
  });

  it('says so when somebody else got it first', async () => {
    onSale();
    api.claim.mockRejectedValueOnce(new MarketError('claimed', 409));
    const bridge = scriptedBridge();
    store.attach({ bridge });

    await store.confirmBuy();

    expect(bridge.send).not.toHaveBeenCalled();
    expect(store.flash).toBe(t('marketplace.claimedByOther'));
  });

  it('never buys what the player cannot afford', async () => {
    onSale();
    store.syncFromGame(10, [], 'Tester');

    await store.confirmBuy();

    expect(api.claim).not.toHaveBeenCalled();
  });
});

describe('cancelling', () => {
  const own = (state: ApiListing['state']) => {
    store.listings = [{ id: ID, item, category: 'jewels', seller: 'You', price: 1000, listedAt: 1, median: 1000, state, mine: true }];
  };

  it('is outright when the row was still pending', async () => {
    own('pending');
    api.cancel.mockResolvedValueOnce({ listing: listing('cancelled'), token: null });
    const bridge = scriptedBridge();
    store.attach({ bridge });

    await store.cancelListing(ID);

    expect(bridge.send).not.toHaveBeenCalled();
    expect(api.settle).not.toHaveBeenCalled();
    expect(store.flash).toBe(t('marketplace.cancelled', { name: displayName(item) }));
  });

  it('brings an active listing back through the game server', async () => {
    own('active');
    const bridge = scriptedBridge(result('cancel', 'ok'));
    store.attach({ bridge });

    await store.cancelListing(ID);

    expect(api.cancel).toHaveBeenCalledWith(ID, 'Tester');
    expect(bridge.send).toHaveBeenCalledWith('cc', ID);
    expect(api.settle).toHaveBeenCalledWith(ID, undefined);
    expect(store.flash).toBe(t('marketplace.cancelled', { name: displayName(item) }));
  });

  it('tells the player to make room when the bag is full', async () => {
    own('active');
    store.attach({ bridge: scriptedBridge(result('cancel', 'noRoom')) });

    await store.cancelListing(ID);

    expect(api.settle).toHaveBeenCalledWith(ID, undefined);
    expect(store.flash).toBe(escrowStatusText('noRoom'));
  });
});

describe('collecting', () => {
  const owed = (...amounts: number[]) => {
    store.payoutOwed = amounts.reduce((a, b) => a + b, 0);
    api.payout.mockResolvedValueOnce({
      payouts: amounts.map((amount, i) => ({ listingId: `${ID.slice(0, -1)}${i}`, token: `d${i}`, amount })),
      total: store.payoutOwed,
    });
  };

  it('sends every token and sums what the game server paid', async () => {
    owed(300, 700);
    const bridge = scriptedBridge(
      result('collect', 'ok', { amount: 300 }),
      result('collect', 'ok', { amount: 700 })
    );
    store.attach({ bridge });

    await store.collectPayout();

    expect(bridge.send).toHaveBeenCalledTimes(2);
    expect(bridge.send).toHaveBeenNthCalledWith(1, 'd0', `${ID.slice(0, -1)}0`);
    expect(api.settlePayout).toHaveBeenCalledTimes(1);
    expect(store.flash).toBe(t('marketplace.collected', { amount: formatZen(1000) }));
  });

  it('stops at the Zen cap and says so, keeping what was paid', async () => {
    owed(300, 700, 900);
    const bridge = scriptedBridge(
      result('collect', 'ok', { amount: 300 }),
      result('collect', 'moneyCap')
    );
    store.attach({ bridge });

    await store.collectPayout();

    expect(bridge.send).toHaveBeenCalledTimes(2);
    expect(api.settlePayout).toHaveBeenCalledTimes(1);
    expect(store.flash).toBe(
      `${t('marketplace.collected', { amount: formatZen(300) })} ${escrowStatusText('moneyCap')}`
    );
  });

  it('skips a box that is not paid but goes on with the rest', async () => {
    owed(300, 700);
    store.attach({
      bridge: scriptedBridge(result('collect', 'notSold'), result('collect', 'ok', { amount: 700 })),
    });

    await store.collectPayout();

    expect(store.flash).toBe(
      `${t('marketplace.collected', { amount: formatZen(700) })} ${escrowStatusText('notSold')}`
    );
  });

  it('does nothing when nothing is owed', async () => {
    store.payoutOwed = 0;
    await store.collectPayout();
    expect(api.payout).not.toHaveBeenCalled();
  });
});

// Adverts to negotiate (ours): no price, no escrow; the buyer whispers the seller's character.
describe('to negotiate', () => {
  async function withAdverts() {
    api.offers.mockResolvedValue({ offers: [advert('o1', 'Seller'), advert('mine', 'Tester')] });
    api.mine.mockResolvedValue({ listings: [], balance: 0, offers: [advert('mine', 'Tester')] } as never);
    await store.refresh();
  }

  const advertRow = (offerId: string) => {
    const row = store.listings.find(l => l.offerId === offerId);
    if (!row) throw new Error(`no advert ${offerId}`);
    return row;
  };

  it('loads adverts beside the priced listings and sorts them after any price', async () => {
    await withAdverts();
    expect(store.listings.filter(l => l.negotiate).map(l => l.offerId)).toEqual(['mine', 'o1']);
    store.setSort('price-desc');
    expect(store.matching[0].id).toBe(OTHER);
    expect(store.matching.slice(1).every(l => l.negotiate)).toBe(true);
  });

  it('still loads the listings from a service that has no adverts', async () => {
    api.offers.mockRejectedValue(new MarketError('HTTP 404', 404));
    await store.refresh();
    expect(store.problem).toBeNull();
    expect(store.listings.map(l => l.id)).toEqual([OTHER]);
  });

  it('opens a whisper to the seller about the item instead of buying', async () => {
    const whisperAbout = vi.fn();
    store.attach({ chat: { whisperAbout } });
    await withAdverts();
    const theirs = advertRow('o1');
    expect(store.canAfford(theirs)).toBe(true);

    store.negotiate(theirs);
    store.negotiate(advertRow('mine'));

    expect(whisperAbout).toHaveBeenCalledTimes(1);
    expect(whisperAbout).toHaveBeenCalledWith('Seller', item);
    expect(api.claim).not.toHaveBeenCalled();
  });

  it('takes an own advert down through the service, not the escrow', async () => {
    await withAdverts();
    await store.cancelListing(advertRow('mine').id);
    expect(api.removeOffer).toHaveBeenCalledWith('mine');
    expect(api.cancel).not.toHaveBeenCalled();
  });

  it('leaves adverts out of the going rate', async () => {
    await withAdverts();
    store.pickForSale(0);
    expect(store.comparableFor(item).every(l => !l.negotiate)).toBe(true);
  });
});

it('searches all catalogue pages and returns to page one after changing a filter', async () => {
  const rows = Array.from({ length: 200 }, (_, n) => listing('active', String(n)));
  api.browse.mockResolvedValueOnce({ listings: rows, total: 201 })
    .mockResolvedValueOnce({ listings: [{ ...listing('active', OTHER), price: 77 }], total: 201 });
  await store.refresh();
  expect(api.browse).toHaveBeenNthCalledWith(2, { limit: 200, offset: 200 });
  await store.loadMore();
  store.setEquipmentFilters({ maxPrice: '77' });
  expect(store.visibleLimit).toBe(30);
  expect(store.matching.map(l => l.id)).toEqual([OTHER]);
});

it('can collect a sold jewel payment with automatic credit enabled and zero Zen owed', async () => {
  store.automaticPayout = true;
  store.payoutOwed = 0;
  store.listings = [{ ...listing('sold'), id: ID, mine: true, median: 1, proceeds: 2, category: 'jewels', item, currency: 'bless' }];
  api.payout.mockResolvedValue({ payouts: [{ listingId: ID, amount: 2, currency: 'bless', token: 'dd' }], total: 0 });
  const bridge = scriptedBridge(result('collect', 'ok', { amount: 2 }));
  store.attach({ bridge });
  await store.collectPayout();
  expect(bridge.send).toHaveBeenCalledWith('dd', ID);
  expect(api.settlePayout).toHaveBeenCalledOnce();
});

it('shows the amounts still collectible from own sales grouped by currency', async () => {
  const sold = (id: string, currency: ApiListing['currency'], proceeds: number) =>
    ({ ...listing('sold', id), currency, proceeds });
  api.mine.mockResolvedValueOnce({ balance: 950, listings: [
    sold('zen', 'zen', 950), sold('pack', 'bless', 30), sold('loose', 'bless', 4),
    sold('coin', 'wcoinc', 7), { ...sold('paid', 'soul', 20), state: 'paid' },
  ] });
  api.browse.mockResolvedValueOnce({ total: 1, listings: [sold('someone-else', 'soul', 5)] });
  await store.refresh();
  expect(Object.fromEntries(store.pendingProceeds)).toEqual({ zen: 950, bless: 34, wcoinc: 7 });
  await store.refresh();
  expect(store.pendingProceeds).toEqual([]);
  store.payoutOwed = 50;
  expect(store.pendingProceeds).toEqual([['zen', 50]]);
});

it('appends thirty results without losing the first batch and resets when switching tabs', async () => {
  const rows = Array.from({ length: 67 }, (_, i) => ({
    id: String(i), seller: 'Tester', category: 'jewels', listedAt: 100-i, price: i, mine: true,
    currency: 'zen' as const, proceeds: null, note: null, offerId: null, state: 'active' as const, item,
  }));
  const feed = vi.fn(async (_tab: string, _category: string, _sort: string, offset: number) =>
    ({ rows: rows.slice(offset,offset+30), counts: { all: rows.length, jewels: rows.length } }));
  store.attach({ api: { ...api, feed } });
  store.open = true;
  await store.refresh();
  expect(store.visibleItems).toHaveLength(30);
  await store.loadMore();
  expect(store.visibleItems).toHaveLength(60);
  await store.loadMore();
  expect(store.visibleItems.map(row => row.id)).toEqual(rows.map(row => row.id));
  expect(store.hasMore).toBe(false);
  expect(feed.mock.calls.map(call => call[3])).toEqual([0, 30, 60]);
  store.setTab('mine');
  await vi.waitFor(() => expect(store.visibleItems).toHaveLength(30));
  expect(feed.mock.lastCall).toEqual(['mine', 'all', 'newest', 0, undefined]);

  feed.mockClear();
  store.setSearch('Tester');
  await vi.waitFor(() => expect(store.visibleItems).toHaveLength(30));
  expect(feed.mock.calls.map(call => call[3])).toEqual([0]);
  expect(store.countsArePartial).toBe(true);

  store.setEquipmentFilters({ minPrice: '62' });
  await vi.waitFor(() => expect(store.visibleItems).toHaveLength(5));
  expect(store.visibleItems[0].price).toBe(62);
  expect(store.hasMore).toBe(false);
  expect(store.countsArePartial).toBe(false);
});
