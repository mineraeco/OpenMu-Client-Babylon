import { useEffect, useMemo, useState } from 'react';
import { observer } from 'mobx-react-lite';
import { MuWindows } from '@/controllers/interface/windowManager';
import { useWindowStackEntry } from '@/controllers/interface/components/mu_window';
import { ItemIcon } from '@/controllers/interface/components/item_icon';
import { helperBonusText } from '@/controllers/interface/itemTooltip';
import { dyeSwatch } from '@/controllers/actors/dyes';
import { ownedDyes } from '@/modules/hero/wardrobe';
import { i18n, t } from '@/i18n';
import { serverSetting } from '@/modules/servers/serverManifest';
import { ItemShop, currencies, type Product } from '@/modules/item_shop';
import { catalogEntries, type CatalogEntry, loadShopMetadata, type PackageMetadata, sectionLabels, type Offer, type ShopSection } from './catalog';

const PAGE_SIZE = 12;
const wcoinCurrency = ['WCoin'] as const;

function shopCurrencies() {
  return serverSetting('wcoinOnlyShop') ? wcoinCurrency : currencies;
}
const sectionsInOrder = Object.keys(sectionLabels) as ShopSection[];

/** MekkaMU: the product level of the Horn of Fenrir (1 black, 2 blue, 3 gold) and of the Dye (1 red to 7 white) is a colour. */
const isColoured = (product: Product) => (product.group === 13 && product.number === 37) || (product.group === 14 && product.number === 250);
const itemLevel = (product: Product) => (isColoured(product) ? 0 : product.level);

function details(product: Product): string {
  const quantity = product.quantity > 1 ? `×${product.quantity}` : '';
  const days = product.minutes % 1440 === 0;
  const duration = product.minutes ? new Intl.NumberFormat(i18n.language, {
    style: 'unit', unit: days ? 'day' : 'minute', unitDisplay: 'short',
  }).format(days ? product.minutes / 1440 : product.minutes) : '';
  return [quantity, duration, itemLevel(product) ? `+${itemLevel(product)}` : ''].filter(Boolean).join(' · ');
}

const Thumbnail = observer(({ product }: { product?: Product }) => {
  // MekkaMU: a Dye shows its colour.
  if (product?.group === 14 && product.number === 250) {
    return <div className="shop-thumb" aria-hidden="true"><i className="shop-dye" style={{ background: dyeSwatch(product.level) }} /></div>;
  }
  return <div className="shop-thumb" aria-hidden="true">
    {product && product.group !== null && product.number !== null
      ? <ItemIcon item={{ group: product.group, num: product.number, lvl: itemLevel(product) }} />
      : <span>◇</span>}
  </div>;
});

const StorageRows = observer(() => {
  const expected = ItemShop.expectedStorageItems;
  if (expected === null || ItemShop.storage.length < expected) return <p>{t('common.loading')}</p>;
  if (!expected) return <p>{t('shop.storage')} · 0</p>;
  return <div className="shop-storage">{ItemShop.storage.map(item => {
    const pack = ItemShop.packages?.find(p => p.products.some(v => v.product === item.product && v.id === item.priceId));
    const product = pack?.products.find(v => v.product === item.product && v.id === item.priceId);
    return <div className="shop-row" key={item.slot}>
      <Thumbnail product={product} /><span>{product?.name || pack?.name || `#${item.product}`}</span>
      <button disabled={!!ItemShop.pending} onClick={() => ItemShop.claim(item)}>{t('marketplace.collect')}</button>
    </div>;
  })}</div>;
});

function expansionDescription(offer: Offer) {
  const product = offer.products[0];
  if (!ItemShop.expansionLimit(product)) return offer.description;
  return t(product.number === 162 ? 'shop.backpackInstant' : 'shop.vaultInstant');
}

const ExpansionAvailability = observer(({ product }: { product: Product }) => {
  const limit = ItemShop.expansionLimit(product);
  if (!limit) return null;
  return <small className="shop-availability">
    {t(product.number === 162 ? 'shop.characterRemaining' : 'shop.accountRemaining', { remaining: limit.remaining, maximum: limit.maximum })}
    {limit.stored && <> · {t('shop.awaitingClaim')}</>}
  </small>;
});

const ProductCard = observer(({ entry, onSelect }: { entry: CatalogEntry; onSelect: (offer: Offer) => void }) => {
  const [priceId, setPriceId] = useState(entry.offers[0].id);
  const { pack, offers } = entry;
  const offer = offers.find(o => o.id === priceId) ?? offers[0];
  const product = offer.products[0];
  // The packages the shop script doesn't describe (ours) show the bonus of their ring or pet.
  const description = expansionDescription(offer) || helperBonusText(product.group, product.number)
    || (product.group === 14 && product.number === 250 ? t('wardrobe.shopBenefit') : '');
  const label = <><Thumbnail product={product} /><span>{pack.name}</span></>;
  // MekkaMU: a colour the account has isn't sold again.
  const owned = product.group === 14 && product.number === 250 && ownedDyes().includes(product.level);
  return <article className="shop-card">
    {description
      ? <details className="shop-details" name="shop-item-benefits">
          <summary>{label}</summary>
          <p className="shop-benefits">{description}</p>
        </details>
      : <div className="shop-card-label">{label}</div>}
    {offers.length > 1
      ? <select aria-label={`${pack.name} · ${t('keys.options')}`} value={offer.id} onChange={e => setPriceId(Number(e.target.value))}>
        {offers.map(o => <option key={o.id} value={o.id}>
          {[details(o.products[0]) || o.products[0].name, `${o.price} ${shopCurrencies()[pack.currency]}`].join(' · ')}
        </option>)}
      </select>
      : <small>{pack.bundle ? offer.products.map(p => p.name).filter(Boolean).join(', ') : details(product)}</small>}
    <ExpansionAvailability product={product} />
    {owned && <small className="shop-availability">{t('wardrobe.owned')}</small>}
    <div className="shop-card-action"><strong>{offer.price} <span>{shopCurrencies()[pack.currency]}</span></strong>
      <button disabled={owned || !ItemShop.allowed || !!ItemShop.pending || ItemShop.expansionLimit(product)?.remaining === 0} onClick={() => onSelect(offer)}>{t('marketplace.buy')}</button>
    </div>
  </article>;
});

const CatalogCards = observer(({ entries, onSelect }: { entries: CatalogEntry[]; onSelect: (offer: Offer) => void }) => {
  if (ItemShop.catalogFailed || (!ItemShop.script && !ItemShop.pending)) {
    return <p>{t('marketplace.noAnswer')} <button aria-label={t('worlds.refresh')} onClick={ItemShop.loadCatalog}>↻</button></p>;
  }
  if (!ItemShop.packages) return <p>{t('common.loading')}</p>;
  if (!entries.length) return <p>{t('marketplace.noMatch')}</p>;
  return <div className="shop-grid">{entries.map(entry =>
    <ProductCard key={entry.pack.id} entry={entry} onSelect={onSelect} />)}</div>;
});

export const ShopDialog = observer(() => {
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [storage, setStorage] = useState(false);
  const [section, setSection] = useState<ShopSection | 'all'>('all');
  const [metadata, setMetadata] = useState<ReadonlyMap<number, PackageMetadata>>(() => new Map());
  const [confirm, setConfirm] = useState<Offer | null>(null);
  const { script, packages } = ItemShop;
  const language = i18n.language;
  useWindowStackEntry('item-shop', true, ItemShop.close);
  useEffect(() => () => { if (ItemShop.open) ItemShop.close(); }, []);
  useEffect(() => {
    let active = true;
    loadShopMetadata(script, language).catch(() => new Map<number, PackageMetadata>()).then(result => {
      if (active) setMetadata(result);
    });
    return () => { active = false; };
  }, [script, language]);
  const wcoinOnly = serverSetting('wcoinOnlyShop');
  const entries = useMemo(() => catalogEntries(packages ?? [], metadata, wcoinOnly), [packages, metadata, wcoinOnly]);
  const expansion = ItemShop.expansion;
  useEffect(() => {
    if (!expansion) return;
    const offer = entries.flatMap(entry => entry.offers).find(offer =>
      offer.products.some(product => product.group === 14 && product.number === expansion));
    if (offer) { setStorage(false); setConfirm(offer); ItemShop.expansion = null; }
  }, [expansion, entries]);
  const counts = new Map<ShopSection, number>();
  for (const entry of entries) counts.set(entry.section, (counts.get(entry.section) ?? 0) + 1);
  const needle = query.trim().toLowerCase();
  const filtered = entries.filter(o => (section === 'all' || section === o.section) &&
    (o.pack.name.toLowerCase().includes(needle) || o.pack.products.some(p => p.name?.toLowerCase().includes(needle))));
  const confirmedDescription = confirm && expansionDescription(confirm);
  const pages = storage ? ItemShop.pages : Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const active = storage ? ItemShop.page : Math.min(page, pages);
  const changePage = (n: number) => storage ? ItemShop.refresh(n) : setPage(n);
  function chooseSection(next: typeof section) { setSection(next); setPage(1); setConfirm(null); }

  return <section className="community-shop" role="dialog" aria-label={t('bottomBar.itemShop')}
    onKeyDown={e => { if (e.key !== 'Escape') e.stopPropagation(); }}
    onKeyUp={e => { if (e.key !== 'Escape') e.stopPropagation(); }}
    style={{ zIndex: MuWindows.zIndexOf('item-shop') }} onPointerDown={e => { e.stopPropagation(); MuWindows.raise('item-shop'); }}>
    <header className="shop-header"><h2>{t('bottomBar.itemShop')}</h2>
      <div className="shop-balances">{shopCurrencies().map((name, i) =>
        <span key={name}>{name}<strong>{ItemShop.balances?.[i].toLocaleString(i18n.language) ?? '…'}</strong></span>)}</div>
      <button className="shop-close" onClick={ItemShop.close} aria-label={t('common.close')}>×</button>
    </header>
    <div className="shop-toolbar"><nav>
      <button aria-pressed={!storage} onClick={() => { setStorage(false); setConfirm(null); }}>{t('marketplace.tab.browse')}</button>
      {/* Purchases go straight to the character; the storage only shows what is still in it (gifts, older purchases). */}
      {(storage || !!ItemShop.expectedStorageItems) && <button aria-pressed={storage} disabled={!ItemShop.allowed} onClick={() => { setStorage(true); setConfirm(null); ItemShop.refresh(); }}>{t('shop.storage')}</button>}
    </nav>
    {!storage && !confirm && <input type="search" value={query} aria-label={t('gm.spawn.searchItems')} placeholder={t('gm.spawn.searchItems')}
      onChange={e => { setQuery(e.target.value); setPage(1); }} />}</div>
    {(ItemShop.message || ItemShop.pending) && <p className="shop-status" role="status">{t(ItemShop.message ?? 'marketplace.status.pending')}</p>}
    <div className={storage ? 'shop-body storage-view' : 'shop-body'}>
      {!storage && <nav className="shop-sections" aria-label={t('marketplace.filters')}>
        <button aria-pressed={section === 'all'} onClick={() => chooseSection('all')}>{t('marketplace.cat.all')}<small>{entries.length}</small></button>
        {sectionsInOrder.filter(s => counts.has(s)).map(s =>
          <button key={s} aria-pressed={section === s} onClick={() => chooseSection(s)}>{t(sectionLabels[s])}<small>{counts.get(s)}</small></button>)}
      </nav>}
      <div className="shop-content">
        {confirm ? <div className="shop-confirm">
          <h3>{t('marketplace.buyThis')}</h3><Thumbnail product={confirm.products[0]} /><h4>{confirm.pack.name}</h4>
          {confirmedDescription && <p className="shop-benefits">{confirmedDescription}</p>}
          <ul>{confirm.products.map(p => <li key={p.id}>{confirm.pack.bundle && p.name} {details(p)}</li>)}</ul>
          <ExpansionAvailability product={confirm.products[0]} />
          <strong>{confirm.price} {shopCurrencies()[confirm.pack.currency]}</strong>
          <div className="shop-confirm-actions"><button onClick={() => setConfirm(null)}>{t('common.cancel')}</button>
          <button disabled={!ItemShop.allowed || !!ItemShop.pending || confirm.products.some(p => ItemShop.expansionLimit(p)?.remaining === 0)} onClick={() => { ItemShop.buy(confirm.pack, confirm.id); setConfirm(null); }}>{t('marketplace.confirm')}</button></div>
        </div> : storage ? <StorageRows /> : <CatalogCards entries={filtered.slice((active - 1) * PAGE_SIZE, active * PAGE_SIZE)} onSelect={setConfirm} />}
      </div>
    </div>
    {!confirm && pages > 1 && <footer><button aria-label={t('marketplace.prev')} disabled={active <= 1} onClick={() => changePage(active - 1)}>‹</button>
      <span>{t('marketplace.page', { page: active, total: pages })}</span>
      <button aria-label={t('marketplace.next')} disabled={active >= pages} onClick={() => changePage(active + 1)}>›</button></footer>}
  </section>;
});
