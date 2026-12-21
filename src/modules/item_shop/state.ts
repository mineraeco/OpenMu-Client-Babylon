import { InventoryConstants } from '@/core/inventoryConstants';
import { Capacity } from '@/modules/inventory/capacity';
import { VaultTabs } from '@/modules/inventory/vaultTabs';
import { makeAutoObservable, runInAction } from 'mobx';
import { serverSetting } from '../servers/serverManifest';
import { Session } from '../session';
import { marketApiUrl } from '../servers/serverServices';
import type { TextKey } from '@/i18n';
import {
  CashShopOpenStatePacket, CashShopPointInfoRequestPacket, CashShopItemBuyRequestPacket,
  CashShopStorageListRequestPacket, CashShopStorageItemConsumeRequestPacket,
} from '@versions/shared/packets/ClientToServerPackets';

export type Product = { id: number; product: number; name: string | null; price: number; quantity: number; minutes: number; group: number | null; number: number | null; level: number };
export type ShopPackage = { id: number; name: string; currency: number; price: number; bundle: boolean; products: Product[] };
export type StoredProduct = { slot: number; priceId: number; product: number };
export const currencies = ['WCoin C', 'WCoin P', 'Goblin Points'] as const;
const scriptCoin = [508, 509, 0];

class ItemShopState {
  open = false;
  allowed = false;
  expansion: 162 | 163 | null = null;
  claimedExpansion: number | null = null;

  expansionStock: { maximum: number; vaultStored: boolean } | null = null;

  setExpansions(data: Uint8Array) {
    if (data.length !== 4) return;
    const [used, maximum, vault, stored] = data;
    if (maximum > InventoryConstants.MaximumNumberOfExtensions || used > InventoryConstants.MaximumNumberOfExtensions || vault > 1 || stored > 1) return;
    Capacity.setInventory(used);
    Capacity.setVault(vault === 1);
    this.expansionStock = { maximum, vaultStored: stored === 1 };
  }

  expansionLimit(product?: Product) {
    const stock = this.expansionStock;
    if (!stock || product?.group !== 14) return null;
    if (product.number === 162) return { remaining: Math.max(0, stock.maximum - Capacity.extensions), maximum: stock.maximum, stored: false };
    // MekkaMU: a certificate is one more vault tab, up to four for the account (inventory/vaultTabs.ts).
    if (product.number === 163) return { remaining: Math.max(0, VaultTabs.maximum - VaultTabs.owned), maximum: VaultTabs.maximum, stored: stock.vaultStored };
    return null;
  }

  openExpansion(number: 162 | 163) {
    if (!this.open) this.toggle();
    this.expansion = number;
  }
  pending: 'open' | 'buy' | 'claim' | null = null;
  message: TextKey | null = null;
  script = '';
  balances: number[] | null = null;
  packages: ShopPackage[] | null = null;
  catalogFailed = false;
  storage: StoredProduct[] = [];
  expectedStorageItems: number | null = null;
  page = 1;
  pages = 1;
  private request = 0;
  private timeout?: ReturnType<typeof setTimeout>;

  constructor() { makeAutoObservable<this, 'timeout' | 'request'>(this, { timeout: false, request: false }, { autoBind: true }); }

  setScript(script: string) {
    this.script = script;
    if (this.open) void this.loadCatalog();
  }

  async loadCatalog() {
    const request = ++this.request;
    this.catalogFailed = false;
    this.packages = null;
    if (!this.script) return;
    try {
      const response = await fetch(`${marketApiUrl()}/shop-catalog?script=${this.script}`, { signal: AbortSignal.timeout(10000) });
      if (!response.ok) throw new Error(String(response.status));
      const data: ShopPackage[] = await response.json();
      if (request === this.request) runInAction(() => { this.packages = data; });
    } catch {
      if (request === this.request) runInAction(() => { this.catalogFailed = true; });
    }
  }

  private waitFor(action: 'open' | 'buy' | 'claim') {
    this.pending = action;
    this.message = null;
    clearTimeout(this.timeout);
    this.timeout = setTimeout(() => runInAction(() => {
      this.pending = null;
      this.allowed = false;
      this.message = 'marketplace.noAnswer';
    }), 10000);
  }

  toggle() {
    if (this.open) return this.close();
    this.open = true;
    if (Session.isOffline || Session.gsSocket?.readyState !== WebSocket.OPEN) {
      this.message = 'marketplace.notConnected';
      return;
    }
    this.waitFor('open');
    void this.loadCatalog();
    Session.sendToGS(CashShopOpenStatePacket.createPacket().buffer);
  }

  close() {
    if (this.open && Session.gsSocket?.readyState === WebSocket.OPEN) {
      const packet = CashShopOpenStatePacket.createPacket();
      packet.IsClosed = true;
      Session.sendToGS(packet.buffer);
    }
    this.reset();
  }

  reset() {
    clearTimeout(this.timeout);
    this.request++;
    this.open = this.allowed = this.catalogFailed = false;
    this.pending = this.message = this.balances = this.packages = null;
    this.expansion = this.claimedExpansion = null;
    this.expansionStock = null;
    this.storage = [];
    this.expectedStorageItems = null;
    this.page = this.pages = 1;
  }

  permission(allowed: boolean) {
    if (!this.open || this.pending !== 'open') return;
    clearTimeout(this.timeout);
    this.pending = null;
    this.allowed = allowed;
    if (allowed) {
      this.refresh();
      // The vault tabs bound how many certificates the account may still buy.
      void VaultTabs.refresh();
    }
    else this.message = 'marketplace.status.failed';
  }

  refresh(page = 1) {
    if (!this.allowed) return;
    this.expectedStorageItems = null;
    Session.sendToGS(CashShopPointInfoRequestPacket.createPacket().buffer);
    const packet = CashShopStorageListRequestPacket.createPacket();
    packet.PageIndex = page;
    Session.sendToGS(packet.buffer);
  }

  buy(pack: ShopPackage, priceId: number) {
    if (!this.allowed || this.pending || (serverSetting('wcoinOnlyShop') && pack.currency !== 0)) return;
    const products = pack.bundle ? pack.products : pack.products.filter(p => p.id === priceId || (priceId === 0 && pack.products.length === 1));
    if (products.some(p => this.expansionLimit(p)?.remaining === 0)) return;
    const packet = CashShopItemBuyRequestPacket.createPacket();
    packet.PackageMainIndex = pack.id;
    packet.ProductMainIndex = priceId;
    packet.CoinIndex = scriptCoin[pack.currency];
    this.waitFor('buy');
    Session.sendToGS(packet.buffer);
  }

  claim(item: StoredProduct) {
    if (!this.allowed || this.pending) return;
    const packet = CashShopStorageItemConsumeRequestPacket.createPacket();
    packet.BaseItemCode = item.slot;
    packet.MainItemCode = item.priceId;
    this.claimedExpansion = this.packages?.flatMap(p => p.products).find(p => p.group === 14 && p.id === item.priceId && p.product === item.product)?.number ?? null;
    this.waitFor('claim');
    Session.sendToGS(packet.buffer);
  }

  result(action: 'buy' | 'claim', code: number) {
    if (!this.open || this.pending !== action) return;
    clearTimeout(this.timeout);
    this.pending = null;
    if (action === 'claim' && code === 0 && !this.expansionStock) {
      if (this.claimedExpansion === 162) Capacity.setInventory(Capacity.extensions + 1);
      if (this.claimedExpansion === 163) void VaultTabs.refresh();
    }
    this.claimedExpansion = null;
    if (code === 0) void VaultTabs.refresh();
    this.message = code === 0 ? 'marketplace.status.success'
      : action === 'buy' && code === 1 ? 'shop.lowBalance'
      : action === 'buy' && code === 2 ? 'warn.inventoryFull'
      : action === 'claim' && code === 21 ? 'warn.inventoryFull' : 'marketplace.status.failed';
    this.refresh();
  }
}
export const ItemShop = new ItemShopState();
