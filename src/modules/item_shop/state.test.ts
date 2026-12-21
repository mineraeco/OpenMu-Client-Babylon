import { afterEach, describe, expect, it, vi } from 'vitest';
const wcoinOnly = vi.hoisted(() => vi.fn(() => false));
vi.mock('../servers/serverManifest', () => ({ serverSetting: wcoinOnly }));
vi.mock('../session', () => ({ Session: { sendToGS: vi.fn() } }));
vi.mock('../servers/serverServices', () => ({ marketApiUrl: () => '/api/market' }));
import { Session } from '../session';
import { ItemShop, type ShopPackage } from './state';
import { VaultTabs } from '../inventory/vaultTabs';

const pack: ShopPackage = { id: 96, name: 'Elite Healing Potion', currency: 0, price: 20, bundle: false, products: [] };

afterEach(() => {
  ItemShop.reset();
  wcoinOnly.mockReturnValue(false);
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe('native shop settlement', () => {
  it('sends one purchase until OpenMU answers, then asks for the authoritative balances and storage', () => {
    const send = vi.spyOn(Session, 'sendToGS').mockImplementation(() => {});
    ItemShop.open = true;
    ItemShop.buy(pack, 12);
    expect(send).not.toHaveBeenCalled();
    ItemShop.allowed = true;
    ItemShop.buy(pack, 12);
    ItemShop.buy(pack, 12);
    expect(send).toHaveBeenCalledTimes(1);
    expect(ItemShop.pending).toBe('buy');
    expect(ItemShop.balances).toBeNull();
    ItemShop.result('buy', 1);
    expect(ItemShop.message).toBe('shop.lowBalance');
    expect(send.mock.calls.map(([packet]) => packet.getUint8(3))).toEqual([3, 1, 5]);
    expect(ItemShop.storage).toEqual([]);
  });

  it('does not request a purchase in another currency in a WCoin-only world', () => {
    const send = vi.spyOn(Session, 'sendToGS').mockImplementation(() => {});
    wcoinOnly.mockReturnValue(true);
    ItemShop.open = ItemShop.allowed = true;
    for (const currency of [1, 2]) ItemShop.buy({ ...pack, currency }, 12);
    expect(send).not.toHaveBeenCalled();
    expect(ItemShop.pending).toBeNull();
  });

  it('uses the server counts for the current character, the account and legacy storage claims', () => {
    ItemShop.open = ItemShop.allowed = true;
    const product = { id: 349, product: 281, group: 14, number: 162, quantity: 1, minutes: 0, price: 1, level: 0, name: null };
    const backpack = { ...pack, products: [product] };
    ItemShop.setExpansions(Uint8Array.of(4, 4, 0, 1));
    expect(ItemShop.expansionLimit(product)).toMatchObject({ remaining: 0, maximum: 4 });
    // MekkaMU: the vault certificate is a vault tab, four for the account (inventory/vaultTabs.ts).
    VaultTabs.owned = 4;
    expect(ItemShop.expansionLimit({ ...product, number: 163 })).toMatchObject({ remaining: 0, maximum: 4, stored: true });
    VaultTabs.owned = 1;
    expect(ItemShop.expansionLimit({ ...product, number: 163 })).toMatchObject({ remaining: 3, maximum: 4 });
    ItemShop.buy(backpack, product.id);
    expect(ItemShop.pending).toBeNull();
    ItemShop.reset();
    ItemShop.open = ItemShop.allowed = true;
    ItemShop.setExpansions(Uint8Array.of(0, 4, 1, 0));
    expect(ItemShop.expansionLimit(product)?.remaining).toBe(4);
    ItemShop.buy(backpack, product.id);
    ItemShop.setExpansions(Uint8Array.of(1, 4, 1, 0));
    ItemShop.result('buy', 0);
    expect(ItemShop.expansionLimit(product)?.remaining).toBe(3);
    ItemShop.packages = [backpack];
    ItemShop.claim({ slot: 0, priceId: product.id, product: product.product });
    ItemShop.setExpansions(Uint8Array.of(2, 4, 1, 0));
    ItemShop.result('claim', 0);
    expect(ItemShop.expansionLimit(product)?.remaining).toBe(2);
  });

  it('requires a new open after an unanswered purchase', () => {
    vi.useFakeTimers();
    const send = vi.spyOn(Session, 'sendToGS').mockImplementation(() => {});
    ItemShop.open = ItemShop.allowed = true;
    ItemShop.buy(pack, 12);
    vi.advanceTimersByTime(11000);
    expect(ItemShop.message).toBe('marketplace.noAnswer');
    ItemShop.buy(pack, 12);
    expect(send).toHaveBeenCalledTimes(1);
  });
});
