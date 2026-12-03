import { itemIsCurrency, marketCurrencies, marketJewels, type MarketCurrency } from '@/core/marketCurrency';
import { currencyName } from '@/modules/marketplace/categories';
import './style.less';
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { observer } from 'mobx-react-lite';
import { useWindowChrome } from '@/controllers/interface/components/mu_window';
import { ItemIcon } from '@/controllers/interface/components/item_icon';
import { ItemTooltip } from '../../components/item_tooltip';
import { t, type TextKey } from '@/i18n';
import { CATEGORIES, displayName } from '@/modules/marketplace/categories';
import { cancellable, stateLabelKey, statePillKey } from '@/modules/marketplace/catalogue';
import { lookClasses } from '@/modules/marketplace/tiers';
import {
  marketSession,
  SORTS,
  formatZen,
  sinceLabel,
  type Tab,
} from '@/modules/marketplace/state';
import type { Listing } from '@/modules/marketplace/mockListings';
import type { HistoryEntry } from '@/modules/marketplace/api';
import { closeButtonSize } from './layout';
import { useIsMobile } from '@/controllers/interface/mobile';

import { CharacterClassNumber, getBaseClass } from '@/core/types';
import { EXCELLENT_FILTER_KEYS } from '@/controllers/interface';
import { classFamilyShortcuts, getClassName } from '@/modules/hero/characterStats';
import { emptyEquipmentFilters } from '@/modules/marketplace/filters';

export const MARKETPLACE_ID = 'marketplace';
export const MARKETPLACE_WIDTH = 910;
export const MARKETPLACE_HEIGHT = 476;

const TABS: { id: Tab; labelKey: TextKey }[] = [
  { id: 'browse', labelKey: 'marketplace.tab.browse' },
  { id: 'mine', labelKey: 'marketplace.tab.mine' },
  { id: 'sell', labelKey: 'marketplace.tab.sell' },
  { id: 'history', labelKey: 'marketplace.tab.history' },
];

/** Price against the going rate, which is the number that says "deal". */
function dealDelta(listing: Listing): { label: string; tone: string } | null {
  if (listing.negotiate || !listing.median) return null;
  const ratio = listing.price / listing.median;
  const pct = Math.round((ratio - 1) * 100);
  if (pct <= -12) return { label: `${pct}%`, tone: 'is-good' };
  if (pct >= 15) return { label: `+${pct}%`, tone: 'is-bad' };
  return null;
}

const nameClass = (item: Listing['item']) =>
  item.isAncient ? ' is-ancient' : item.isExcellent ? ' is-excellent' : '';

/** The window asks the service again this often while it is open. */
const REFRESH_MS = 10_000;

/** Current state of the seller's listing. */
const StatePill = observer(({ listing }: { listing: Listing }) => {
  const pillKey = statePillKey(listing.state);
  const labelKey = stateLabelKey(listing.state);
  if (!pillKey) return null;
  return (
    <span className={`mp-state is-${listing.state}`} title={listing.state === 'sold' ? t(pillKey) : labelKey ? t(labelKey) : undefined}>
      {t(pillKey)}
    </span>
  );
});

/**
 * The one control a row carries: Buy on somebody else's listing, Cancel on
 * the seller's own while that is still allowed, nothing otherwise. Never a
 * Buy button on an own row - the service refuses it, and offering it was how
 * a row "for sale" could be one nobody had collected yet.
 */
const RowAction = observer(({ listing }: { listing: Listing }) => {
  if (listing.mine) {
    if (!cancellable(listing)) return null;
    return (
      <button
        className="mp-btn is-quiet"
        disabled={marketSession.current.busy}
        onClick={() => marketSession.current.cancelListing(listing.id)}
      >
        {t('common.cancel')}
      </button>
    );
  }
  // Up to negotiate (ours): a whisper to the seller instead of a buy.
  if (listing.negotiate) {
    return (
      <button className="mp-btn" title={t('marketplace.negotiateHint')} onClick={() => marketSession.current.negotiate(listing)}>
        {t('marketplace.negotiate')}
      </button>
    );
  }
  const affordable = marketSession.current.canAfford(listing);
  return (
    <button
      className="mp-btn"
      disabled={!affordable || marketSession.current.busy}
      onClick={() => marketSession.current.askBuy(listing)}
    >
      {affordable ? t('marketplace.buy') : t('marketplace.short')}
    </button>
  );
});

const CurrencyAmount = observer(({ amount, currency = 'zen' }: { amount: number | null; currency?: MarketCurrency }) => {
  const label = currencyName(currency);
  const value = amount === null ? '…' : formatZen(amount);
  const jewel = currency === 'zen' || currency === 'wcoinc' ? null : marketJewels[currency];
  return <span className="mp-currency" data-currency={currency} title={label} aria-label={`${value} ${label}`}>
    <span className="mp-currency-icon" aria-hidden="true">
      {jewel ? <ItemIcon item={{ group: jewel[0], num: jewel[1] }} /> : <b>{currency === 'zen' ? 'Z' : 'W'}</b>}
    </span>
    {value}
  </span>;
});

const Price = observer(({ listing }: { listing: Listing }) =>
  listing.negotiate ? (
    <span className="mp-negotiate">{t('marketplace.toNegotiate')}</span>
  ) : (
    <CurrencyAmount amount={listing.price} currency={listing.currency} />
  )
);

/** What the seller of an advert wants for it, under the name. */
const Note = observer(({ listing }: { listing: Listing }) =>
  listing.note ? (
    <div className="mp-offer-note" title={listing.note}>
      {listing.note}
    </div>
  ) : null
);

/**
 * Nothing to show, and the two reasons for it read very differently: the
 * marketplace not being open yet is not the same as a filter matching nothing.
 */
const EmptyState = observer(() => (
  <div className="mp-empty">
    {marketSession.current.isEmpty ? t('marketplace.empty') : t('marketplace.noMatch')}
  </div>
));

function itemHoverEvents(id: string | number) {
  const show = (e: ReactPointerEvent<HTMLElement>) => marketSession.current.hover(id, e.clientX, e.clientY);
  return { onPointerEnter: show, onPointerMove: show, onPointerLeave: () => marketSession.current.unhover(id) };
}

const ListingCard = observer(({ listing }: { listing: Listing }) => {
  // Your own price is never "short": the red is for what you cannot buy.
  const affordable = !!listing.mine || marketSession.current.canAfford(listing);
  const deal = dealDelta(listing);

  return (
    <div
      className={`mp-card ${lookClasses(listing.item)}`}
      {...itemHoverEvents(listing.id)}
    >
      <div className="mp-card-icon">
        <ListingIcon item={listing.item} />
      </div>

      <div className="mp-card-body">
        <div className={`mp-card-name${nameClass(listing.item)}`}>
          {displayName(listing.item)}
        </div>
        <Note listing={listing} />
        <div className="mp-card-meta">
          <span className="mp-card-seller">
            {/* Your own card says so with its pill and its Cancel; the
                name would only crowd the age out. */}
            {!listing.mine && (
              <>
                {listing.seller}
                <span className="mp-dot">.</span>
              </>
            )}
            {sinceLabel(listing.listedAt)}
          </span>
          {listing.mine ? (
            <StatePill listing={listing} />
          ) : (
            deal && <span className={`mp-deal ${deal.tone}`}>{deal.label}</span>
          )}
        </div>
        <div className="mp-card-foot">
          <span className={`mp-price${affordable ? '' : ' is-short'}`}>
            <Price listing={listing} />
          </span>
          <RowAction listing={listing} />
        </div>
      </div>
    </div>
  );
});

/** The same listing as one of the frame's ruled bands. */
const ListingRow = observer(({ listing }: { listing: Listing }) => {
  const affordable = !!listing.mine || marketSession.current.canAfford(listing);
  const deal = dealDelta(listing);

  return (
    <div
      className={`mp-row ${lookClasses(listing.item)}`}
      {...itemHoverEvents(listing.id)}
    >
      <div className="mp-row-icon">
        <ListingIcon item={listing.item} />
      </div>

      <div className="mp-row-name">
        <div className={`mp-card-name${nameClass(listing.item)}`}>
          {displayName(listing.item)}
        </div>
        <Note listing={listing} />
      </div>

      <div className="mp-row-seller">{listing.seller}</div>
      <div className="mp-row-age">{sinceLabel(listing.listedAt)}</div>
      <div className="mp-row-deal">
        {listing.mine ? (
          <StatePill listing={listing} />
        ) : (
          deal && <span className={`mp-deal ${deal.tone}`}>{deal.label}</span>
        )}
      </div>

      <div className={`mp-row-price${affordable ? '' : ' is-short'}`}>
        <Price listing={listing} />
      </div>

      {/* Always one cell, even when empty: the grid counts children. */}
      <div className="mp-row-action">
        <RowAction listing={listing} />
      </div>
    </div>
  );
});

const Rail = observer(() => {
  const selling = marketSession.current.tab === 'sell';
  // On the sell tab the same rail narrows the bag instead of the catalogue.
  const counts = selling ? marketSession.current.bagCounts : marketSession.current.categoryCounts;
  const partial = !selling && marketSession.current.countsArePartial;

  return (
    <div className="mp-rail" data-no-drag>
      {marketSession.current.tab !== 'mine' && marketSession.current.tab !== 'history' && (
        <>
          <div className="mp-rail-list">
            {CATEGORIES.map(c => (
              <button
                key={c.id}
                className={`mp-rail-item${marketSession.current.category === c.id ? ' is-on' : ''}`}
                onClick={() => marketSession.current.setCategory(c.id)}
              >
                <span>{t(c.labelKey)}</span>
                <span className="mp-rail-count">{partial && !counts[c.id] ? '…' : (counts[c.id] ?? 0) + (partial ? '+' : '')}</span>
              </button>
            ))}
          </div>

          {!selling && (
            <div className="mp-rail-filters">
              <button
                className={`mp-chip${marketSession.current.excellentOnly ? ' is-on' : ''}`}
                onClick={() => marketSession.current.toggleExcellentOnly()}
              >
                {t('marketplace.excellentOnly')}
              </button>
              <button
                className={`mp-chip${marketSession.current.affordableOnly ? ' is-on' : ''}`}
                onClick={() => marketSession.current.toggleAffordableOnly()}
              >
                {t('marketplace.affordable')}
              </button>
            </div>
          )}
        </>
      )}

      {marketSession.current.tab !== 'sell' && marketSession.current.tab !== 'history' && (
        <div className="mp-rail-foot">
          <div className="mp-count">
            {t('marketplace.listings', { count: marketSession.current.resultCount + (partial ? '+' : '') })}
          </div>
        </div>
      )}
    </div>
  );
});

/** What the same item is already going for, so a price can be judged. */
const MarketRate = observer(({ item }: { item: Listing['item'] }) => {
  const rows = marketSession.current.comparableFor(item);
  const floor = rows.find(l => (l.currency ?? 'zen') === marketSession.current.sellCurrency &&
    (item.group !== -1 || item.lotAmount === l.item.lotAmount))?.price;

  return (
    <div className="mp-rate">
      <div className="mp-panel-head">
        {t('marketplace.onTheMarket')}
        {rows.length > 0 && (
          <span className="mp-rate-count">
            {t('marketplace.listedCount', { count: rows.length })}
          </span>
        )}
      </div>

      {rows.length === 0 ? (
        <div className="mp-rate-none">{t('marketplace.nothingLikeIt')}</div>
      ) : (
        <>
          {floor !== undefined && <div className="mp-rate-floor">
            {t('marketplace.cheapest')} <CurrencyAmount amount={floor} currency={marketSession.current.sellCurrency} />
          </div>}

          <div className="mp-rate-rows">
            {rows.slice(0, 6).map(l => (
              <div key={l.id} className={`mp-rate-row${l.mine ? ' is-mine' : ''}`} {...itemHoverEvents(l.id)}>
                <span className={`mp-rate-name${nameClass(l.item)}`}>{displayName(l.item)}</span>
                <span className="mp-rate-seller">{l.seller}</span>
                <span className="mp-rate-price"><CurrencyAmount amount={l.price} currency={l.currency} /></span>
              </div>
            ))}
          </div>

          {floor !== undefined && <button
            className="mp-btn is-quiet"
            onClick={() => marketSession.current.setSellPrice(String(Math.max(1, floor - 1)))}
          >
            {t('marketplace.undercut')}
          </button>}
        </>
      )}
    </div>
  );
});

const ClassShortcuts = observer(() => {
  const store = marketSession.current;
  const selected = store.equipmentFilters.classFamilies;
  return (
    <div className="mp-class-shortcuts" role="group" aria-label={t('marketplace.equipClass')}>
      <span aria-hidden="true">{t('marketplace.equipClass')}</span>
      {classFamilyShortcuts.map(([label, characterClass]) => {
        const family = getBaseClass(characterClass);
        const pressed = selected.includes(family);
        return (
          <button key={family} type="button" className={`mp-chip${pressed ? ' is-on' : ''}`}
            aria-pressed={pressed} title={getClassName(characterClass)}
            onClick={() => store.setEquipmentFilters({
              characterClass: null,
              classFamilies: pressed ? selected.filter(id => id !== family) : [...selected, family],
            })}>
            {label}
          </button>
        );
      })}
    </div>
  );
});

const EquipmentFilters = observer(() => {
  const filters = marketSession.current.equipmentFilters;
  const count = Number(filters.characterClass !== null) + Number(filters.level !== null)
    + Number(Boolean(filters.minPrice)) + Number(Boolean(filters.maxPrice)) + filters.excellent.length + Number(Boolean(marketSession.current.filterCurrency));
  const priceLabel = (key: TextKey) => `${t('marketplace.price')} (${t(key)})`;
  return (
    <details className="mp-more-filters">
      <summary className="mp-btn">{t('marketplace.filters')}{count > 0 && ` (${count})`}</summary>
      <div className="mp-filter-panel">
        <label>{t('marketplace.equipClass')}
          <select className="mp-select" value={filters.characterClass ?? ''} onChange={e => marketSession.current.setEquipmentFilters({
            characterClass: e.target.value === '' ? null : Number(e.target.value), classFamilies: [],
          })}>
            <option value="">{t('marketplace.cat.all')}</option>
            {Object.values(CharacterClassNumber).filter((v): v is number => typeof v === 'number').map(v => (
              <option key={v} value={v}>{getClassName(v)}</option>
            ))}
          </select>
        </label>
        <label>{t('common.level')}
          <select className="mp-select" value={filters.level ?? ''} onChange={e => marketSession.current.setEquipmentFilters({
            level: e.target.value === '' ? null : Number(e.target.value),
          })}>
            <option value="">{t('marketplace.cat.all')}</option>
            {Array.from({ length: 16 }, (_, n) => <option key={n} value={n}>+{n}</option>)}
          </select>
        </label>
        <label>{t('marketplace.currency')}
          <select className="mp-select" value={marketSession.current.filterCurrency}
            onChange={e => marketSession.current.setFilterCurrency(e.target.value as MarketCurrency | '')}>
            <option value="">{t('marketplace.cat.all')}</option>
            {marketSession.current.currencies.map(currency => <option key={currency} value={currency}>{currencyName(currency)}</option>)}
          </select>
        </label>
        {(['minPrice', 'maxPrice'] as const).map((key, index) => (
          <label key={key}>{priceLabel(index === 0 ? 'chaos.word.minimum' : 'chaos.word.maximum')}
            <input className="mp-input" type="text" inputMode="numeric" maxLength={10} value={filters[key]}
              onChange={e => { if (/^\d*$/.test(e.target.value)) marketSession.current.setEquipmentFilters({ [key]: e.target.value }); }} />
          </label>
        ))}
        <fieldset>
          <legend>Excellent</legend>
          {EXCELLENT_FILTER_KEYS.map(key => <label key={key}>
            <input type="checkbox" checked={filters.excellent.includes(key)} onChange={e => marketSession.current.setEquipmentFilters({
              excellent: e.target.checked ? [...filters.excellent, key] : filters.excellent.filter(k => k !== key),
            })} />
            {t(key, { kind: `${t('item.kind.damage')} / ${t('item.kind.wizardry')}`, value: 'X' })}
          </label>)}
        </fieldset>
        <button className="mp-btn" onClick={() => { marketSession.current.setEquipmentFilters(emptyEquipmentFilters); marketSession.current.setFilterCurrency(''); }}>{t('options.reset')}</button>
      </div>
    </details>
  );
});

const SELL_BATCH_SIZE = 30;

const ListingIcon = observer(({ item }: { item: Listing['item'] }) => item.group === -1
  ? <b className="wallet-lot-icon">{item.num === 0 ? 'Z' : 'W'}</b> : <ItemIcon item={item} />);

const SellTab = observer(() => {
  const store = marketSession.current;
  const [lotCurrency, setLotCurrency] = useState<'zen' | 'wcoinc' | null>(null);
  const [quantity, setQuantity] = useState('');
  const amount = Number(quantity);
  const balance = lotCurrency ? (store.currencyBalance(lotCurrency) ?? 0) : 0;
  const [visibleCount, setVisibleCount] = useState(SELL_BATCH_SIZE);
  const { inventory, sellPick } = marketSession.current;
  const bag = marketSession.current.bagFiltered;
  const expand = () => setVisibleCount(count => Math.min(bag.length, count + SELL_BATCH_SIZE));
  const gridRef = useRef<HTMLDivElement>(null);
  const moreRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const more = moreRef.current;
    if (!more || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) setVisibleCount(count => Math.min(bag.length, count + SELL_BATCH_SIZE));
    }, { root: gridRef.current });
    observer.observe(more);
    return () => observer.disconnect();
  }, [visibleCount, bag.length]);
  function cancelDraft() {
    setLotCurrency(null);
    setQuantity('');
    store.pickForSale(null);
  }
  const picked = lotCurrency ? { group: -1, num: lotCurrency === 'zen' ? 0 : 1, lotAmount: amount || 0 }
    : sellPick === null ? null : inventory[sellPick]?.item ?? null;

  return (
    <div className={`mp-sell${picked ? ' has-selection' : ''}`}>
      <div className="mp-sell-bag">
        <div className="mp-panel-head mp-bag-head">
          {t('marketplace.yourBag')}
          {store.mode !== 'offline' && store.currencies.includes('wcoinc') && <span className="mp-wallet-choices">
            {(['zen','wcoinc'] as const).map(c => <button key={c} type="button" aria-pressed={lotCurrency === c}
              onClick={() => { setLotCurrency(lotCurrency === c ? null : c); setQuantity(''); store.pickForSale(null);
                if (store.sellCurrency === c) store.setSellCurrency(c === 'zen' ? 'wcoinc' : 'zen'); }}>
              {currencyName(c)}</button>)}</span>}
        </div>
        <div className="mp-sell-grid" ref={gridRef}>
          {bag.length === 0 && (
            <div className="mp-empty">
              {inventory.length === 0
                ? t('marketplace.bagEmpty')
                : t('marketplace.bagNoneOfKind')}
            </div>
          )}
          {bag.slice(0, visibleCount).map(({ item, index }) => (
            <button
              key={inventory[index].slot}
              aria-pressed={sellPick === index}
              className={`mp-sell-slot${sellPick === index ? ' is-on' : ''}`}
              onClick={() => { setLotCurrency(null); marketSession.current.pickForSale(sellPick === index ? null : index); }}
              {...itemHoverEvents(inventory[index].slot)}
            >
              <i className="mp-bag-icon" aria-hidden="true"><ItemIcon item={item} /></i><span>{displayName(item)}</span>
            </button>
          ))}
          {visibleCount < bag.length && <button ref={moreRef} type="button" className="mp-btn is-quiet mp-bag-more"
            onClick={expand}>{t('marketplace.loadMore')}</button>}
        </div>
      </div>

      {picked ? (
        <div className="mp-sell-split">
          <MarketRate item={picked} />

          <div className="mp-sell-form">
            <div className="mp-panel-head mp-draft-heading">{t('marketplace.yourItem')}
              <button type="button" className="mp-btn is-quiet" onClick={cancelDraft}>{t('common.cancel')}</button>
            </div>

            <div className="mp-sell-picked">
              <div className="mp-card-icon">
                <ListingIcon item={picked} />
              </div>
              <div className={`mp-card-name${nameClass(picked)}`}>{displayName(picked)}</div>
            </div>

            {lotCurrency && <label className="mp-sell-price">{t('prompt.quantity')} · {balance.toLocaleString()} {currencyName(lotCurrency)}
              <input className="mp-input" type="number" min={1} max={balance} value={quantity} onChange={e => setQuantity(e.target.value)} /></label>}
            <label className="mp-sell-price">
              {t('marketplace.currency')}
              <select className="mp-select" value={marketSession.current.sellCurrency}
                onChange={e => marketSession.current.setSellCurrency(e.target.value as MarketCurrency)}>
                {marketSession.current.currencies.filter(c => !itemIsCurrency(picked, c)).map(currency => <option key={currency} value={currency}>{currencyName(currency)}</option>)}
              </select>
            </label>
            <label className="mp-sell-price">
              <span>{t('marketplace.price')}</span>
              <input
                className="mp-input"
                inputMode="numeric"
                value={marketSession.current.sellPrice}
                placeholder="0"
                onChange={e => marketSession.current.setSellPrice(e.target.value)}
              />
            </label>

            <button
              className="mp-btn is-wide"
              disabled={store.sellPriceValue <= 0 || store.busy || (!!lotCurrency && (!Number.isSafeInteger(amount) || amount < 1 || amount > balance))}
              onClick={() => store.listForSale(lotCurrency ? { currency: lotCurrency, amount } : undefined)}
            >
              {t('marketplace.listIt')}
            </button>

            <p className="mp-note">{t('marketplace.sellNote')}</p>
          </div>
        </div>
      ) : (
        <div className="mp-empty">{t('marketplace.pickToPrice')}</div>
      )}
    </div>
  );
});

const STATUS_KEY: Record<HistoryEntry['status'], TextKey> = {
  success: 'marketplace.status.success',
  failed: 'marketplace.status.failed',
  pending: 'marketplace.status.pending',
};

const KIND_KEY: Record<HistoryEntry['kind'], TextKey> = {
  sale: 'marketplace.kind.sale',
  purchase: 'marketplace.kind.purchase',
  payout: 'marketplace.kind.payout',
};

/**
 * What happened, newest first: each listing the player sold or tried to,
 * each purchase, each payout, and how it ended. The service's own words for
 * the ending sit under the item name.
 */
const HistoryTab = observer(() => {
  const rows = marketSession.current.history;
  return (
    <div className="mp-hist">
      <div className="mp-hist-row mp-hist-head">
        <span />
        <span>{t('marketplace.colItem')}</span>
        <span>{t('marketplace.colStatus')}</span>
        <span>{t('marketplace.colWhen')}</span>
        <span className="mp-row-price-head">{t('marketplace.price')}</span>
      </div>
      {rows.length === 0 && <div className="mp-empty">{t('marketplace.historyEmpty')}</div>}
      {rows.map(row => (
        <div key={row.id} className="mp-hist-row">
          <div className="mp-row-icon">{row.item && <ListingIcon item={row.item} />}</div>
          <div className="mp-hist-what">
            <div className={`mp-card-name${row.item ? nameClass(row.item) : ''}`}>
              {row.item ? displayName(row.item) : t(KIND_KEY[row.kind])}
            </div>
            <div className="mp-hist-note" title={row.note}>
              {row.item ? `${t(KIND_KEY[row.kind])} - ${row.note}` : row.note}
            </div>
          </div>
          <div>
            <span className={`mp-status is-${row.status}`}>{t(STATUS_KEY[row.status])}</span>
          </div>
          <div className="mp-row-age">{sinceLabel(row.at)}</div>
          <div className="mp-row-price">
            <CurrencyAmount amount={row.zen} currency={row.currency} />
          </div>
        </div>
      ))}
    </div>
  );
});

const ConfirmDialog = observer(() => {
  const listing = marketSession.current.confirming;
  if (!listing) return null;
  return (
    // Outside the rail and content regions, so it needs its own no-drag mark:
    // the window's pointerdown otherwise captures the pointer and the click
    // never lands.
    <div className="mp-modal" data-no-drag>
      <div className="mp-modal-box">
        <div className="mp-modal-title">{t('marketplace.buyThis')}</div>
        <div className="mp-modal-item">
          <div className="mp-card-icon">
            <ListingIcon item={listing.item} />
          </div>
          <div>
            <div className={`mp-card-name${nameClass(listing.item)}`}>
              {displayName(listing.item)}
            </div>
            <div className="mp-card-meta">
              {t('marketplace.fromSeller', { seller: listing.seller })}
            </div>
          </div>
        </div>
        <div className="mp-modal-price">
          <CurrencyAmount amount={listing.price} currency={listing.currency} />
        </div>
        <div className="mp-modal-buttons">
          <button
            className="mp-btn"
            disabled={marketSession.current.busy}
            onClick={() => marketSession.current.confirmBuy()}
          >
            {t('marketplace.confirm')}
          </button>
          <button className="mp-btn is-quiet" onClick={() => marketSession.current.cancelBuy()}>
            {t('common.cancel')}
          </button>
        </div>
      </div>
    </div>
  );
});

export const MarketplaceWindow = observer(() => {
  const chrome = useWindowChrome(MARKETPLACE_ID, {
    width: MARKETPLACE_WIDTH,
    height: MARKETPLACE_HEIGHT,
    onClose: () => marketSession.current.close(),
  });
  const mobile = useIsMobile();

  const sold = marketSession.current.soldListings;
  const { flash } = marketSession.current;
  useEffect(() => {
    if (!flash) return;
    const timer = window.setTimeout(() => marketSession.current.clearFlash(), 2200);
    return () => window.clearTimeout(timer);
  }, [flash]);

  // Somebody buys one of the player's listings while the window is open,
  // and the sale credits a balance; polling is what shows it.
  const { open } = marketSession.current;
  useEffect(() => {
    if (!open) return;
    const timer = window.setInterval(() => { if (!marketSession.current.loading && !marketSession.current.busy) void marketSession.current.refresh(); }, REFRESH_MS);
    return () => window.clearInterval(timer);
  }, [open]);

  if (!marketSession.current.open) return null;

  const hovered = marketSession.current.hoveredItem;
  const store = marketSession.current;
  const cards = store.visibleItems;
  const more = store.hasMore && <button type="button" className="mp-btn is-quiet mp-load-more"
    disabled={store.loading} onClick={() => void store.loadMore()}>{t('marketplace.loadMore')}</button>;
  const appendOnScroll = (event: React.UIEvent<HTMLDivElement>) => {
    const list = event.currentTarget;
    if (list.scrollTop > 0 && list.scrollHeight - list.scrollTop - list.clientHeight <= 12) void store.loadMore();
  };
  const browsing = marketSession.current.tab === 'browse' || marketSession.current.tab === 'mine';

  // On a phone it sits in the window's corner, big enough for a finger (layout.ts).
  const size = closeButtonSize(chrome.scale, mobile);
  const closeButton = (
    <button
      data-no-drag
      className="mp-close"
      aria-label={t('common.close')}
      style={mobile ? { width: size, height: size, fontSize: Math.round(size / 2) } : undefined}
      onClick={() => marketSession.current.close()}
    >
      x
    </button>
  );

  return (
    <div
      ref={chrome.ref as (el: HTMLDivElement | null) => void}
      role="dialog"
      aria-label={t('marketplace.title')}
      tabIndex={-1}
      className="mp-window"
      onPointerDown={chrome.onPointerDown}
      style={chrome.anchored ? {
        ...chrome.style, left: '50%', top: '50%', right: 'auto', bottom: 'auto',
        transform: `translate(-50%, -50%) scale(${chrome.scale})`, transformOrigin: 'center',
      } : chrome.style}
    >
      <header className="mp-plaque">
        <h2 className="mp-title">{t('marketplace.title')}</h2>

        <nav className="mp-tabs" data-no-drag>
          {TABS.map(tab => (
            <button
              key={tab.id}
              className={`mp-tab${marketSession.current.tab === tab.id ? ' is-on' : ''}`}
              onClick={() => marketSession.current.setTab(tab.id)}
            >
              {t(tab.labelKey)}
            </button>
          ))}
        </nav>

        <div className="mp-wallet">
          {marketCurrencies.filter(currency => marketSession.current.currencies.includes(currency)).map(currency =>
            <CurrencyAmount key={currency} amount={marketSession.current.currencyBalance(currency)} currency={currency} />)}
        </div>

        {closeButton}
      </header>

      <Rail />

      <section className="mp-content" data-no-drag>
        {browsing && (
          <div className="mp-toolbar">
            <select
              className="mp-select"
              value={marketSession.current.sort}
              onChange={e => marketSession.current.setSort(e.target.value as (typeof SORTS)[number]['id'])}
            >
              {SORTS.map(s => (
                <option key={s.id} value={s.id}>
                  {t(s.labelKey)}
                </option>
              ))}
            </select>

            <input
              className="mp-input mp-search"
              placeholder={t('marketplace.search')}
              value={marketSession.current.search}
              onChange={e => marketSession.current.setSearch(e.target.value)}
            />

            <EquipmentFilters />
            <div className="mp-viewswitch">
              <button
                className={`mp-viewbtn${marketSession.current.view === 'list' ? ' is-on' : ''}`}
                aria-pressed={marketSession.current.view === 'list'}
                title={t('marketplace.listView')}
                onClick={() => marketSession.current.setView('list')}
              >
                <svg viewBox="0 0 12 12" width="13" height="13" aria-hidden="true">
                  <rect x="0" y="1" width="12" height="2" rx="0.5" fill="currentColor" />
                  <rect x="0" y="5" width="12" height="2" rx="0.5" fill="currentColor" />
                  <rect x="0" y="9" width="12" height="2" rx="0.5" fill="currentColor" />
                </svg>
              </button>
              <button
                className={`mp-viewbtn${marketSession.current.view === 'grid' ? ' is-on' : ''}`}
                aria-pressed={marketSession.current.view === 'grid'}
                title={t('marketplace.gridView')}
                onClick={() => marketSession.current.setView('grid')}
              >
                <svg viewBox="0 0 12 12" width="13" height="13" aria-hidden="true">
                  <rect x="0" y="0" width="5" height="5" rx="0.5" fill="currentColor" />
                  <rect x="7" y="0" width="5" height="5" rx="0.5" fill="currentColor" />
                  <rect x="0" y="7" width="5" height="5" rx="0.5" fill="currentColor" />
                  <rect x="7" y="7" width="5" height="5" rx="0.5" fill="currentColor" />
                </svg>
              </button>
            </div>
          </div>
        )}

        {browsing && <ClassShortcuts />}

        {marketSession.current.tab === 'mine' && (sold.length > 0 || marketSession.current.payoutOwed > 0) && (
          <div className="mp-owed">
            <div className="mp-payout-summary">
              <strong>{t('marketplace.kind.payout')}</strong>
              {marketSession.current.pendingProceeds.map(([currency, amount]) => (
                <span key={currency}><CurrencyAmount amount={amount} currency={currency} /> {currencyName(currency)}</span>
              ))}
              {sold.length > 0 && <details className="mp-payout-sales">
                <summary>{t('marketplace.kind.sale')} ({sold.length})</summary>
                <ul>{sold.map(listing => <li key={listing.id}>
                  <span className={nameClass(listing.item)}>{displayName(listing.item)}</span>
                  <span><CurrencyAmount amount={listing.proceeds ?? null} currency={listing.currency} /> {currencyName(listing.currency ?? 'zen')}</span>
                </li>)}</ul>
              </details>}
            </div>
            <button
              className="mp-btn"
              disabled={marketSession.current.busy}
              onClick={() => marketSession.current.collectPayout()}
            >
              {t('marketplace.collect')}
            </button>
          </div>
        )}

        {browsing ? (
          marketSession.current.view === 'grid' ? (
            <div key={store.tab} className="mp-grid" onScroll={appendOnScroll}>
              {cards.map(listing => (
                <ListingCard key={listing.id} listing={listing} />
              ))}
              {more}
              {cards.length === 0 && !store.loading && <EmptyState />}
            </div>
          ) : (
            <div key={store.tab} className="mp-list" onScroll={appendOnScroll}>
              <div className="mp-row mp-row-head">
                <span />
                <span>{t('marketplace.colItem')}</span>
                <span>{t('marketplace.colSeller')}</span>
                <span>{t('marketplace.colListed')}</span>
                <span />
                <span className="mp-row-price-head">{t('marketplace.price')}</span>
                <span />
              </div>
              {cards.map(listing => (
                <ListingRow key={listing.id} listing={listing} />
              ))}
              {more}
              {cards.length === 0 && !store.loading && <EmptyState />}
            </div>
          )
        ) : marketSession.current.tab === 'history' ? (
          <HistoryTab />
        ) : (
          <SellTab key={marketSession.current.category} />
        )}
      </section>

      {flash && <div className="mp-flash">{flash}</div>}

      <ConfirmDialog />

      {hovered && hovered.group >= 0 && marketSession.current.hovered && !marketSession.current.confirming && (
        <ItemTooltip
          item={hovered}
          x={marketSession.current.hovered.x}
          y={marketSession.current.hovered.y}
          context="plain"
        />
      )}
    </div>
  );
});
