import { MARKET_BATCH_SIZE, type MarketFeedEntry, type MarketFeedPage } from '../../core/marketFeed';
import { itemIsCurrency, marketJewelUnits, maximumPrice, validCurrencyLot, type CurrencyLot, type MarketCurrency } from '../../core/marketCurrency';
import { currencyName } from './categories';
import { action, comparer, observable, makeAutoObservable, runInAction } from 'mobx';
import * as realApi from './api';
import { MarketError, type HistoryEntry } from './api';
import { CATEGORIES, categoryOf, displayName, type CategoryId } from './categories';
import { isOnSale, mergeCatalogue } from './catalogue';
import { buildMockListings, type Listing } from './mockListings';
import type { EscrowResult, EscrowStatusName } from '@/controllers/net/protocols';
import type { Item } from '../../ecs/world';
import { i18n, t, type TextKey } from '../../i18n';

import { emptyEquipmentFilters, matchesEquipmentFilters, type EquipmentFilters } from './filters';

export type Tab = 'browse' | 'mine' | 'sell' | 'history';
export type Sort = 'newest' | 'price-asc' | 'price-desc' | 'deal';
export type View = 'list' | 'grid';

export const SORTS: { id: Sort; labelKey: TextKey }[] = [
  { id: 'newest', labelKey: 'marketplace.sort.newest' },
  { id: 'price-asc', labelKey: 'marketplace.sort.priceAsc' },
  { id: 'price-desc', labelKey: 'marketplace.sort.priceDesc' },
  { id: 'deal', labelKey: 'marketplace.sort.deal' },
];

function feedListing(row: MarketFeedEntry): Listing {
  return { id: row.id, item: row.item, seller: row.seller, price: row.price, median: row.price,
    listedAt: row.listedAt, category: categoryOf(row.item), mine: row.mine, state: row.state ?? undefined,
    proceeds: row.proceeds ?? undefined, currency: row.currency ?? undefined, note: row.note ?? undefined,
    negotiate: !!row.offerId, offerId: row.offerId ?? undefined };
}

/** An item in the bag with the slot it sits in, which is what a listing names. */
export type BagEntry = { item: Item; slot: number };

/** The service, as the store calls it. The real one is `./api`; tests and the harness swap it. */
export type MarketApi = Pick<
  typeof realApi,
  | 'browse'
  | 'mine'
  | 'history'
  | 'list'
  | 'settle'
  | 'claim'
  | 'release'
  | 'cancel'
  | 'payout'
  | 'settlePayout'
  | 'offers'
  | 'removeOffer'
> & Partial<Pick<typeof realApi, 'feed'>>;

/** The game, as the store needs it: a token in, the server's answer out. */
type EscrowBridge = {
  send(tokenHex: string, listingId: string): Promise<EscrowResult>;
};

/** The game's chat, for an advert to negotiate: a whisper to the seller with the item linked. */
type ChatBridge = {
  whisperAbout(seller: string, item: Item): void;
};

export type MarketDeps = { api: MarketApi; bridge: EscrowBridge; chat: ChatBridge };

const noBridge: EscrowBridge = {
  send: () => Promise.reject(new Error(t('marketplace.notConnected'))),
};

const noChat: ChatBridge = { whisperAbout: () => {} };

/** The game server's answer, in the player's words. Null for `ok`. */
export function escrowStatusText(status: EscrowStatusName, currency: MarketCurrency = 'zen'): string | null {
  if (currency !== 'zen' && status === 'notEnoughMoney') return t('shop.lowBalance') + ' (' + currencyName(currency) + ')';
  if (currency === 'wcoinc' && status === 'moneyCap') return t('marketplace.escrow.moneyCap').replace(/Zen/i, 'WCoin C');
  if (status === 'ok') return null;
  return t(`marketplace.escrow.${status}` as TextKey);
}

/**
 * Marketplace window state.
 *
 * Deliberately imports no `Store`: the window must be mountable on its own so
 * it can be looked at without a game session (see `marketplace.html`). What it
 * needs from the game - the player's Zen and their bag - is pushed in from
 * the world page, and what it sends to the game goes through a bridge the
 * world page installs (`gameBridge.ts`).
 *
 * Every commit is the same three steps: ask the service for a token, hand the
 * token to the game server and wait for its result, then tell the service to
 * settle. The item and the Zen move in the player's own session, so the bag
 * and the wallet here follow through the ordinary inventory packets.
 */
export class MarketplaceStore {
  open = false;
  tab: Tab = 'browse';
  category: CategoryId = 'all';
  search = '';
  sort: Sort = 'newest';
  /**
   * Opens on the list every time, deliberately not remembered: the list is
   * the view that answers "what is for sale and what does it cost", and the
   * grid is for browsing by eye.
   */
  view: View = 'list';
  visibleLimit = MARKET_BATCH_SIZE;
  private feedCounts: Record<string, number> | null = null;
  private feedOffset = 0;
  private feedCursor: string | undefined;
  private unreadRows = false;
  private requestVersion = 0;
  private sales: Listing[] | null = null;
  equipmentFilters = { ...emptyEquipmentFilters };
  automaticPayout = false;
  excellentOnly = false;
  affordableOnly = false;

  /** Pushed in by the world page; the dev harness sets its own. */
  zen = 0;
  wcoin: number | null = null;
  currencies: MarketCurrency[] = ['zen'];
  sellCurrency: MarketCurrency = 'zen';
  filterCurrency: MarketCurrency | '' = '';
  /** What the player could put up for sale. Pushed in the same way. */
  inventory: BagEntry[] = [];
  /** The character the tokens are minted for. Pushed in from the world page. */
  characterName = '';

  /**
   * Empty until a service fills it.
   *
   * The fixtures are for looking at the window, and they must never reach a
   * player: every one of them is invented, so a live build would offer things
   * nobody is selling and take fake Zen for them. Development builds and the
   * standalone harness seed them explicitly instead.
   */
  listings: Listing[] = [];

  /** Listing id or inventory slot under the pointer. */
  hovered: { id: string | number; x: number; y: number } | null = null;
  /** A purchase the player has clicked but not confirmed. */
  confirming: Listing | null = null;
  /** Set for a moment after an action, so the window can say how it went. */
  flash: string | null = null;
  /** Zen from sales waiting to be collected, as the service sums it. */
  payoutOwed = 0;
  pendingSales = 0;
  /** What happened to this player's listings, purchases and payouts, newest first. */
  history: HistoryEntry[] = [];
  /** A commit is in flight: the buttons that would start another wait. */
  busy = false;

  /** Sell tab: which bag entry is picked, and the price typed for it. */
  sellPick: number | null = null;
  sellPrice = '';
  private retired = false;
  private bindings: MarketDeps = { api: realApi, bridge: noBridge, chat: noChat };

  constructor() {
    makeAutoObservable<this, 'deps' | 'bindings' | 'retired'>(this, { deps: false, bindings: false, retired: false, syncFromGame: action });
    if (APP_STAGE === 'dev') this.seedFixtures();
  }

  private get deps(): MarketDeps {
    if (this.retired) throw new Error(t('marketplace.notConnected'));
    return this.bindings;
  }

  retire(): void {
    this.retired = true;
    this.close();
  }

  /** Swaps the service or the game out: the world page, the harness, a test. */
  attach(deps: Partial<MarketDeps>): void {
    this.bindings = { ...this.bindings, ...deps };
  }

  /** Fills the catalogue with invented listings. Never call this in a live build. */
  seedFixtures(): void {
    this.listings = buildMockListings();
    // A few invented rows for the history tab, one of each kind and status.
    const kinds = ['sale', 'purchase', 'payout', 'sale', 'sale', 'purchase'] as const;
    const statuses = ['success', 'failed', 'pending', 'pending', 'success', 'failed'] as const;
    const notes = ['sold to Faelan', 'no room in the bag', 'waiting to be collected', 'not sold yet', 'sold to Xanthe', 'somebody else got it'];
    this.history = this.listings.slice(0, 6).map((l, i) => ({
      id: `H${i}`,
      kind: kinds[i],
      item: kinds[i] === 'payout' ? null : l.item,
      zen: kinds[i] === 'payout' ? 12_500_000 : l.price,
      status: statuses[i],
      note: notes[i],
      at: Date.now() - i * 3_600_000 * 5,
    }));
  }

  /** Pulls the history from the service. */
  async loadHistory(): Promise<void> {
    if (this.mode === 'offline') return;
    try {
      const { history } = await this.deps.api.history();
      runInAction(() => {
        this.history = history;
      });
    } catch {
      // The catalogue's own refresh reports the service being away.
    }
  }

  /** No listings at all, as opposed to none matching the current filters. */
  get isEmpty(): boolean {
    return (this.feedCounts?.all ?? this.listings.length) === 0;
  }

  /**
   * Whether a service is answering.
   *
   * `live` is the real marketplace. `offline` is a development build with
   * nothing running behind it, where the fixtures stand and the actions edit
   * them locally. A live build that cannot reach the service stays `live`
   * with an empty catalogue rather than inventing one.
   */
  mode: 'unknown' | 'live' | 'offline' = 'unknown';
  /** Set when the service refuses or cannot be reached, for the window to show. */
  problem: string | null = null;
  loading = false;

  toggle(): void {
    if (this.open) {
      this.close();
      return;
    }

    this.open = true;
    this.visibleLimit = MARKET_BATCH_SIZE;
    void this.refresh();
  }

  /**
   * Pulls the catalogue and this player's own listings from the service.
   *
   * The window shows what the service holds and nothing else: no optimistic
   * rows, no local edits that survive a reload. Every action below re-reads
   * rather than patching state, because the service is the only thing that
   * knows what the game database says about a box.
   */
  private async browseCatalogue() {
    const page = await this.deps.api.browse({ limit: 200 });
    const listings = [...page.listings];
    while (listings.length < page.total) {
      const next = await this.deps.api.browse({ limit: 200, offset: listings.length });
      if (!next.listings.length) break;
      listings.push(...next.listings);
    }
    return { listings: [...new Map(listings.map(row => [row.id, row])).values()] };
  }

  private get clientFilters(): boolean {
    return !!(this.search.trim() || this.affordableOnly || this.excellentOnly || this.filterCurrency
      || !comparer.structural(this.equipmentFilters, emptyEquipmentFilters));
  }

  private async readFeed(feed: typeof realApi.feed, append: boolean, version: number) {
    const tab = this.tab === 'mine' ? 'mine' : 'browse';
    const filterLocally = this.clientFilters;
    const category = tab === 'mine' || filterLocally ? 'all' : this.category;
    let offset = append ? this.feedOffset : 0;
    let cursor = append ? this.feedCursor : undefined;
    const limit = this.visibleLimit;
    const rows: Listing[] = append ? this.listings.slice() : [];
    const needle = this.search.trim().toLowerCase();
    const inView = (row: Listing) => (!filterLocally || this.passesFilters(row, needle))
      && (tab === 'mine' || this.category === 'all' || row.category === this.category);
    let matches = rows.filter(inView).length;
    let unreadRows: boolean;
    let batch: MarketFeedPage;
    do {
      batch = await feed(tab, category, this.sort, offset, cursor);
      if (version !== this.requestVersion) return;
      const page = batch.rows.map(feedListing);
      rows.push(...page);
      matches += page.filter(inView).length;
      offset += page.length;
      cursor = batch.nextCursor ?? undefined;
      unreadRows = batch.nextCursor !== undefined ? batch.nextCursor !== null
        : page.length === MARKET_BATCH_SIZE && offset < (batch.counts[category] ?? 0);
    } while (unreadRows && matches < limit);
    runInAction(() => {
      this.listings = [...new Map(rows.map(row => [row.id, row])).values()];
      this.feedOffset = offset;
      this.feedCursor = cursor;
      this.unreadRows = unreadRows;
      this.feedCounts = filterLocally ? null : batch.counts;
    });
  }

  async refresh(append = false): Promise<void> {
    if (this.mode === 'offline') return;

    const version = ++this.requestVersion;
    runInAction(() => {
      this.loading = true;
    });

    try {
      const feed = this.tab === 'browse' || this.tab === 'mine' ? this.deps.api.feed : undefined;
      const catalogue = async () => {
        if (feed) {
          await this.readFeed(feed, append, version);
          return null;
        }
        const [all, adverts] = await Promise.all([this.browseCatalogue(),
          this.deps.api.offers().catch(() => ({ offers: [] }))]);
        return { all, adverts };
      };
      const [full, own] = await Promise.all([catalogue(), append ? null : this.deps.api.mine(!!feed)]);
      if (version !== this.requestVersion || this.retired) return;
      runInAction(() => {
        this.mode = 'live';
        this.problem = null;
        this.loading = false;
        if (!own) return;
        if (full) {
          this.listings = mergeCatalogue(full.all.listings, own.listings, full.adverts.offers, own.offers ?? []);
          this.feedCounts = null;
          this.unreadRows = false;
        }
        this.sales = mergeCatalogue([], own.listings.filter(row => row.state === 'sold'));
        this.automaticPayout = own.automaticPayout ?? false;
        this.payoutOwed = own.balance;
        this.pendingSales = this.automaticPayout ? 0 : own.listings.filter(row => row.state === 'sold').length;
        this.wcoin = own.wcoin ?? null;
        this.currencies = own.currencies ?? ['zen'];
        if (!this.currencies.includes(this.sellCurrency)) this.setSellCurrency('zen');
      });
      if (this.tab === 'history') await this.loadHistory();
    } catch (error) {
      if (version !== this.requestVersion || this.retired) return;
      runInAction(() => {
        this.loading = false;
        if (append) this.visibleLimit -= MARKET_BATCH_SIZE;
        // In a development build the fixtures are the point, so a service that
        // is not running is not an error - it is the harness.
        if (APP_STAGE === 'dev' && this.listings.length > 0) {
          this.mode = 'offline';
          return;
        }
        this.mode = 'live';
        this.problem = error instanceof Error ? error.message : t('marketplace.unreachable');
      });
    }
  }

  close(): void {
    this.pickForSale(null);
    this.open = false;
    this.requestVersion++;
    this.loading = false;
    this.closeTransients();
  }

  private closeTransients(): void {
    this.hovered = null;
    this.confirming = null;
  }

  setTab(tab: Tab): void {
    // The sell tab shares the category rail, but it opens on everything you
    // carry: arriving at it with a bag filtered to whatever you last browsed
    // reads as an empty bag.
    if (this.tab === 'sell' && tab !== 'sell') this.pickForSale(null);
    if (tab === 'sell') this.category = 'all';
    this.tab = tab;
    this.resetFeed();
    this.closeTransients();
    if (tab === 'history' && !this.deps.api.feed) void this.loadHistory();
  }

  setEquipmentFilters(change: Partial<EquipmentFilters>): void {
    this.equipmentFilters = { ...this.equipmentFilters, ...change };
    this.resetFeed();
  }

  setCategory(category: CategoryId): void {
    this.hovered = null;
    this.category = category;
    this.resetFeed();
  }

  setSearch(search: string): void {
    this.search = search;
    this.resetFeed();
  }

  setSort(sort: Sort): void {
    this.sort = sort;
    this.resetFeed();
  }

  setView(view: View): void {
    this.view = view;
  }

  private resetFeed(): void {
    this.visibleLimit = MARKET_BATCH_SIZE;
    if (this.open && this.deps.api.feed && this.mode !== 'offline') {
      this.feedCounts = null;
      this.feedOffset = 0;
      this.feedCursor = undefined;
      this.unreadRows = false;
      this.listings = [];
      void this.refresh();
    }
  }

  toggleExcellentOnly(): void {
    this.excellentOnly = !this.excellentOnly;
    this.resetFeed();
  }

  toggleAffordableOnly(): void {
    this.affordableOnly = !this.affordableOnly;
    this.resetFeed();
  }

  get resultCount(): number {
    const category = this.tab === 'mine' ? 'all' : this.category;
    return this.feedCounts?.[category] ?? this.matching.length;
  }

  get countsArePartial(): boolean {
    return this.unreadRows && this.feedCounts === null;
  }

  get hasMore(): boolean {
    return this.unreadRows || this.matching.length > this.visibleLimit;
  }

  async loadMore(): Promise<void> {
    if (this.loading || !this.hasMore) return;
    this.visibleLimit += MARKET_BATCH_SIZE;
    if (this.unreadRows && this.matching.length < this.visibleLimit) await this.refresh(true);
  }

  hover(id: string | number, x: number, y: number): void {
    if (this.hovered?.id === id) return;
    this.hovered = { id, x, y };
  }

  unhover(id: string | number): void {
    if (this.hovered?.id === id) this.hovered = null;
  }

  /** How many listings sit in each rail, for the counts beside the labels. */
  get categoryCounts(): Record<string, number> {
    if (this.feedCounts) return this.feedCounts;
    const counts: Record<string, number> = { all: 0 };
    for (const c of CATEGORIES) counts[c.id] = 0;
    for (const l of this.filteredListings) {
      counts.all++;
      counts[l.category] = (counts[l.category] ?? 0) + 1;
    }
    return counts;
  }

  /**
   * The bag under the same category rail the catalogue uses, carrying each
   * entry's index into `inventory` so picking one still addresses the bag.
   */
  get bagFiltered(): { item: Item; index: number }[] {
    return this.inventory
      .map((entry, index) => ({ item: entry.item, index }))
      .filter(e => this.category === 'all' || categoryOf(e.item) === this.category);
  }

  get bagCounts(): Record<string, number> {
    const counts: Record<string, number> = { all: this.inventory.length };
    for (const c of CATEGORIES) counts[c.id] ??= 0;
    for (const { item } of this.inventory) {
      const id = categoryOf(item);
      counts[id] = (counts[id] ?? 0) + 1;
    }
    return counts;
  }

  private get filteredListings(): Listing[] {
    const needle = this.search.trim().toLowerCase();
    // The catalogue is what is actually buyable. A seller's own rows in every
    // other state - being listed, reserved, sold, coming back - are for the
    // My Listings tab only, and were the "for sale but never taken" rows
    // before this filter existed.
    const pool =
      this.tab === 'mine' ? this.listings.filter(l => l.mine) : this.listings.filter(isOnSale);

    return pool.filter(listing => this.passesFilters(listing, needle));
  }

  private passesFilters(l: Listing, needle: string): boolean {
    if (this.filterCurrency && (l.negotiate || (l.currency ?? 'zen') !== this.filterCurrency)) return false;
    if (!matchesEquipmentFilters(l, this.equipmentFilters)) return false;
    if (this.excellentOnly && !l.item.isExcellent) return false;
    if (this.affordableOnly && !this.canAfford(l)) return false;
    if (needle && !displayName(l.item).toLowerCase().includes(needle)) {
      if (!l.seller.toLowerCase().includes(needle)) return false;
    }
    return true;
  }

  get matching(): Listing[] {
    const filtered = this.tab === 'browse' && this.category !== 'all'
      ? this.filteredListings.filter(l => l.category === this.category)
      : this.filteredListings;
    // Adverts to negotiate have no price: the price sorts put them last.
    const priceless = (l: Listing) => (l.negotiate ? 1 : 0);
    const sorted = filtered.slice();
    const compareCurrency = (a: Listing, b: Listing) => (a.currency ?? 'zen').localeCompare(b.currency ?? 'zen');
    switch (this.sort) {
      case 'price-asc':
        sorted.sort((a, b) => priceless(a) - priceless(b) || compareCurrency(a, b) || a.price - b.price);
        break;
      case 'price-desc':
        sorted.sort((a, b) => priceless(a) - priceless(b) || compareCurrency(a, b) || b.price - a.price);
        break;
      case 'deal':
        sorted.sort((a, b) => priceless(a) - priceless(b) || (a.negotiate ? 0 : a.price / a.median - b.price / b.median));
        break;
      default:
        sorted.sort((a, b) => b.listedAt - a.listedAt);
    }
    return sorted;
  }

  get visibleItems(): Listing[] {
    return this.matching.slice(0, this.visibleLimit);
  }

  get soldListings(): Listing[] {
    return this.sales ?? this.listings.filter(row => row.mine && row.state === 'sold');
  }

  get hoveredItem(): Item | null {
    const id = this.hovered?.id;
    if (id === undefined) return null;
    if (typeof id === 'number') return this.inventory.find(entry => entry.slot === id)?.item ?? null;
    return this.listings.find(listing => listing.id === id)?.item ?? null;
  }

  canAfford(listing: Listing): boolean {
    if (listing.negotiate) return true;
    const currency = listing.currency ?? 'zen';
    const available = this.currencyBalance(currency);
    return available === null || available >= listing.price;
  }

  get pendingProceeds(): [MarketCurrency, number][] {
    const totals = new Map<MarketCurrency, number>();
    for (const listing of this.soldListings) {
      if (!listing.mine || listing.state !== 'sold' || !listing.proceeds || listing.proceeds < 0) continue;
      const currency = listing.currency ?? 'zen';
      totals.set(currency, (totals.get(currency) ?? 0) + listing.proceeds);
    }
    // Older services may return a Zen balance without the individual sales.
    if (!totals.has('zen') && this.payoutOwed > 0) totals.set('zen', this.payoutOwed);
    return [...totals];
  }

  currencyBalance(currency: MarketCurrency): number | null {
    if (currency === 'zen') return this.zen;
    if (currency === 'wcoinc') return this.wcoin;
    return this.inventory.reduce((total, { item }) => total + marketJewelUnits(currency, item), 0);
  }

  askBuy(listing: Listing): void {
    this.confirming = listing;
  }

  cancelBuy(): void {
    this.confirming = null;
  }

  // ---- the three-step commits --------------------------------------------

  private setFlash(text: string | null): void {
    runInAction(() => {
      this.flash = text;
    });
  }

  private setBusy(busy: boolean): void {
    runInAction(() => {
      this.busy = busy;
    });
  }

  /**
   * Tells the service to read the box after a result packet, whatever the
   * status said. A settle that fails is logged, not shown: the service's own
   * sweep reads the same box later, and the player has already seen the game
   * server's answer.
   */
  private async settle(listingId: string, result: EscrowResult): Promise<void> {
    const item = result.status === 'ok' && result.item ? Array.from(result.item) : undefined;
    try {
      await this.deps.api.settle(listingId, item);
    } catch (error) {
      console.warn(`marketplace: settle of ${listingId} failed`, error);
    }
  }

  private static errorText(error: unknown, fallback: TextKey): string {
    return error instanceof Error && error.message ? error.message : t(fallback);
  }

  /**
   * Buys the listing the player confirmed: the service reserves it for this
   * buyer and mints a token, the game server takes the Zen and puts the item
   * in the bag, and the service settles. A refusal (no room, not enough Zen)
   * gives the claim straight back so the listing is on sale again at once
   * rather than after the claim timeout.
   */
  async confirmBuy(): Promise<void> {
    const listing = this.confirming;
    if (!listing || !this.canAfford(listing) || this.busy) return;

    runInAction(() => {
      this.confirming = null;
    });

    if (this.mode === 'offline') {
      // A development build with no service: the Zen and the listing move
      // locally so the flow can be walked end to end.
      this.zen -= listing.price;
      this.listings = this.listings.filter(l => l.id !== listing.id);
      this.flash = t('marketplace.bought', { name: displayName(listing.item) });
      return;
    }

    const name = displayName(listing.item);
    this.setBusy(true);
    try {
      const { token } = await this.deps.api.claim(listing.id, this.characterName, listing.currency ?? 'zen');
      const result = await this.deps.bridge.send(token, listing.id);
      await this.settle(listing.id, result);
      if (result.status === 'ok') {
        this.setFlash(t('marketplace.bought', { name }));
      } else {
        await this.deps.api.release(listing.id).catch(error => {
          console.warn(`marketplace: release of ${listing.id} failed`, error);
        });
        this.setFlash(escrowStatusText(result.status, listing.currency));
      }
    } catch (error) {
      if (error instanceof MarketError && error.status === 409) {
        this.setFlash(t('marketplace.claimedByOther'));
      } else {
        this.setFlash(MarketplaceStore.errorText(error, 'marketplace.buyRefused'));
      }
    } finally {
      this.setBusy(false);
    }
    await this.refresh();
  }

  /**
   * Pulls one of the player's own listings. A row the game server has not
   * taken yet is cancelled outright (no token); an active one comes back
   * through the game server, which needs room in the bag for it.
   */
  async cancelListing(id: string): Promise<void> {
    const listing = this.listings.find(l => l.id === id);
    if (!listing || this.busy) return;
    const name = displayName(listing.item);

    if (listing.offerId && this.mode !== 'offline') {
      await this.removeOffer(listing.offerId, name);
      return;
    }

    if (this.mode === 'offline') {
      this.listings = this.listings.filter(l => l.id !== id);
      this.flash = t('marketplace.cancelled', { name });
      return;
    }

    this.setBusy(true);
    try {
      const { token } = await this.deps.api.cancel(id, this.characterName);
      if (token === null) {
        this.setFlash(t('marketplace.cancelled', { name }));
      } else {
        const result = await this.deps.bridge.send(token, id);
        await this.settle(id, result);
        this.setFlash(
          result.status === 'ok'
            ? t('marketplace.cancelled', { name })
            : escrowStatusText(result.status)
        );
      }
    } catch (error) {
      this.setFlash(MarketplaceStore.errorText(error, 'marketplace.cancelFailed'));
    } finally {
      this.setBusy(false);
    }
    await this.refresh();
  }

  pickForSale(index: number | null): void {
    this.sellPick = index;
    this.sellPrice = '';
    const item = index === null ? null : this.inventory[index]?.item;
    if (item && itemIsCurrency(item, this.sellCurrency)) this.setSellCurrency('zen');
  }

  private async removeOffer(offerId: string, name: string): Promise<void> {
    this.setBusy(true);
    try {
      await this.deps.api.removeOffer(offerId);
      this.setFlash(t('marketplace.cancelled', { name }));
    } catch (error) {
      this.setFlash(MarketplaceStore.errorText(error, 'marketplace.cancelFailed'));
    } finally {
      this.setBusy(false);
    }
    await this.refresh();
  }

  /** Someone else's advert: the chat opens on a whisper to the seller with the item linked. */
  negotiate(listing: Listing): void {
    if (!listing.negotiate || listing.mine) return;
    this.deps.chat.whisperAbout(listing.seller, listing.item);
    this.close();
  }

  setSellCurrency(currency: MarketCurrency): void {
    this.sellCurrency = currency;
    this.setSellPrice(this.sellPrice);
  }

  setFilterCurrency(currency: MarketCurrency | ''): void {
    this.filterCurrency = currency;
    this.resetFeed();
  }

  setSellPrice(value: string): void {
    // Digits only, and never above the game's own Zen ceiling.
    const digits = value.replace(/\D/g, '').slice(0, 10);
    const n = Number(digits || 0);
    const limit = maximumPrice(this.sellCurrency);
    this.sellPrice = n > limit ? String(limit) : digits;
  }

  get sellPriceValue(): number {
    return Number(this.sellPrice || 0);
  }

  /**
   * What the same item is going for right now, cheapest first. Matched on the
   * base item rather than the exact roll: a seller wants to see every Dragon
   * Armor on the market, then judge their own +9 excellent against them.
   */
  comparableFor(item: Item): Listing[] {
    const wallet = item.group === -1;
    const rows = this.listings.filter(l => isOnSale(l) && !l.negotiate &&
      l.item.group === item.group && l.item.num === item.num &&
      (wallet || (l.currency ?? 'zen') === this.sellCurrency));
    if (!wallet) return rows.sort((a, b) => a.price - b.price);
    // Different payment currencies have no exchange rate. Compare unit prices within each currency.
    return rows.sort((a, b) => {
      const ac = a.currency ?? 'zen', bc = b.currency ?? 'zen';
      if (ac !== bc) return ac === this.sellCurrency ? -1 : bc === this.sellCurrency ? 1 : ac.localeCompare(bc);
      return a.price / (a.item.lotAmount || 1) - b.price / (b.item.lotAmount || 1);
    });
  }

  /**
   * Lists the picked item: the service opens a `pending` row and mints a
   * token, the game server takes the item out of the bag and answers with
   * its own bytes for it, and the service settles with those. Only then is
   * the row on sale.
   */
  async listForSale(lot?: CurrencyLot): Promise<void> {
    const index = this.sellPick;
    if (lot && (this.mode === 'offline' || !validCurrencyLot(lot, this.sellCurrency) ||
      !this.currencies.includes(lot.currency) || lot.amount > (this.currencyBalance(lot.currency) ?? 0))) return;
    const entry = lot ? { slot: 0, item: { group: -1, num: lot.currency === 'zen' ? 0 : 1, lotAmount: lot.amount } } :
      index === null ? null : this.inventory[index];
    if (!entry || itemIsCurrency(entry.item, this.sellCurrency) || this.sellPriceValue <= 0 || this.busy) return;
    const { item, slot } = entry;
    const name = displayName(item);

    if (this.mode === 'offline') {
      this.listings = [
        {
          id: `L${Math.random().toString(36).slice(2, 7)}`,
          item,
          category: categoryOf(item),
          seller: t('marketplace.you'),
          price: this.sellPriceValue,
          currency: this.sellCurrency,
          listedAt: Date.now(),
          median: this.sellPriceValue,
          mine: true,
        },
        ...this.listings,
      ];
      this.inventory = this.inventory.filter((_, i) => i !== index);
      this.sellPick = null;
      this.sellPrice = '';
      this.flash = t('marketplace.listedFlash', { name });
      this.setTab('mine');
      return;
    }

    const price = this.sellPriceValue;
    this.setBusy(true);
    try {
      const { listing, token } = await this.deps.api.list({
        lot,
        character: this.characterName,
        slot,
        price,
        currency: this.sellCurrency,
        category: categoryOf(item),
        item,
      });
      const result = await this.deps.bridge.send(token, listing.id);
      await this.settle(listing.id, result);
      if (result.status === 'ok') {
        runInAction(() => {
          this.sellPick = null;
          this.sellPrice = '';
          this.flash = t('marketplace.listedFlash', { name });
        });
        this.setTab('mine');
      } else {
        this.setFlash(escrowStatusText(result.status));
        // The item stayed in the bag: drop the pending row now instead of showing it as waiting
        // until the service's sweep cancels it.
        if (result.status === 'notTradable') await this.deps.api.cancel(listing.id, this.characterName).catch(() => undefined);
      }
    } catch (error) {
      this.setFlash(MarketplaceStore.errorText(error, 'marketplace.listRefused'));
    } finally {
      this.setBusy(false);
    }
    await this.refresh();
  }

  /**
   * Collects the Zen from sales: one token per sold box, sent one after
   * another, the amounts summed as the game server confirms them. The wallet
   * has a ceiling, so a `moneyCap` stops the run and says so; the rest waits
   * for the next Collect.
   */
  async collectPayout(): Promise<void> {
    if ((!this.listings.some(l => l.mine && l.state === 'sold') && this.payoutOwed <= 0) || this.busy) return;

    if (this.mode === 'offline') {
      this.zen += this.payoutOwed;
      this.flash = t('marketplace.collected', { amount: formatZen(this.payoutOwed) });
      this.payoutOwed = 0;
      return;
    }

    this.setBusy(true);
    const collected = new Map<MarketCurrency, number>();
    let stopped: string | null = null;
    try {
      const { payouts } = await this.deps.api.payout(this.characterName);
      if (payouts.length === 0) {
        stopped = t('marketplace.nothingToCollect');
      }
      for (const { listingId, token, currency = 'zen' } of payouts) {
        const result = await this.deps.bridge.send(token, listingId);
        if (result.status === 'ok') {
          collected.set(currency, (collected.get(currency) ?? 0) + result.amount);
          continue;
        }
        if (result.status === 'expired' || result.status === 'boxGone') {
          stopped ??= t('marketplace.nothingToCollect');
          continue;
        }
        stopped = escrowStatusText(result.status, currency);
        if (result.status === 'moneyCap') break;
      }
    } catch (error) {
      stopped = MarketplaceStore.errorText(error, 'marketplace.collectFailed');
    } finally {
      this.setBusy(false);
    }

    try {
      await this.deps.api.settlePayout();
    } catch (error) {
      console.warn('marketplace: payout settle failed', error);
    }

    const summary = [...collected].map(([currency, n]) => currency === 'zen'
      ? t('marketplace.collected', { amount: formatZen(n) })
      : `${t('marketplace.pill.paid')} · ${formatZen(n)} ${currencyName(currency)}`).join(' · ');
    this.setFlash([summary, stopped].filter(Boolean).join(' ') || t('marketplace.collectFailed'));
    await this.refresh();
  }

  clearFlash(): void {
    this.flash = null;
  }

  /** The world page pushes the live numbers in; the harness pushes fixtures. */
  syncFromGame(zen: number, inventory: BagEntry[], characterName = ''): void {
    if (characterName) this.characterName = characterName;
    this.zen = zen;
    const picked = this.sellPick === null ? undefined : this.inventory[this.sellPick];
    if (picked) {
      const index = inventory.findIndex(entry => entry.slot === picked.slot && comparer.structural(entry.item, picked.item));
      this.sellPick = index >= 0 ? index : null;
    }
    this.inventory = inventory;
  }
}

export const marketSession = observable.object({ current: new MarketplaceStore() }, { current: observable.ref });

export function formatZen(zen: number): string {
  // Grouping follows the player's language: 1,250,000 in English, 1.250.000
  // in Spanish and German, 1 250 000 in French.
  return zen.toLocaleString(i18n.language);
}

/** "2h ago" / "3d ago", short enough for a card corner. */
export function sinceLabel(at: number): string {
  const mins = Math.max(0, Math.floor((Date.now() - at) / 60000));
  if (mins < 60) return t('marketplace.agoMinutes', { value: mins });
  const hours = Math.floor(mins / 60);
  if (hours < 24) return t('marketplace.agoHours', { value: hours });
  return t('marketplace.agoDays', { value: Math.floor(hours / 24) });
}
