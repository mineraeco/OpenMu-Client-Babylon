import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { runInAction } from 'mobx';

vi.hoisted(() => {
  const g = globalThis as Record<string, unknown>;
  g.location ??= { href: 'http://localhost/', search: '', hostname: 'localhost', protocol: 'http:' };
});

// Skills first: they keep the app import cycle in order (versions/shared/skills/readme.md).
await import('@versions/shared/skills/skillVisuals');
const { installNet } = await import('./net');
const { Merchant } = await import('./state');
const { Economy } = await import('../economy/economy');
const { events } = await import('../events');
const { bloodCastleWindow } = await import('../events/bloodCastle');
const { Session } = await import('@/modules/session');
const { MuWindows } = await import('@/controllers/interface');
const { EventBus } = await import('@/core/eventBus');
const { CloseNpcRequestPacket, SellItemToNpcRequestPacket, TradeCancelPacket } = await import('@versions/shared/packets/ClientToServerPackets');
const { CastleSiegeTaxRateNotificationPacket, CastleSiegeTaxTypeEnum, NpcItemSellResultPacket, NpcWindowResponsePacket, NpcWindowResponseNpcWindowEnum } = await import('@versions/shared/packets/ServerToClientPackets');
const { Hero } = await import('../hero');
const { Bag } = await import('../inventory');
const { itemValue } = await import('@/controllers/item_rules');
const { JewelMix } = await import('../chaos_mix/jewelMix');

installNet();

const sent: number[] = [];
vi.spyOn(Session, 'sendToGS').mockImplementation(b => void sent.push(b.getUint8(2)));
const walk = () => EventBus.emit('heroWalked', {});

beforeEach(() => {
  runInAction(() => {
    Session.isOffline = false;
  });
  sent.length = 0;
});

describe('NPC sales near the Zen limit', () => {
  const slot = 12;
  const item = { group: 0, num: 0, durability: 20 };
  const limit = 2_147_483_647;
  const price = itemValue(item, 1);

  function prepareSale(balance: number, offline = false) {
    expect(price).toBeGreaterThan(1);
    Merchant.openNpcShop();
    runInAction(() => {
      Session.isOffline = offline;
      Hero.money = balance;
      Hero.items[slot] = item;
    });
    Bag.pickInventoryItem(slot);
    Merchant.sellPickedItemToNpc();
  }

  function reply(success: boolean, money: number) {
    const packet = NpcItemSellResultPacket.createPacket();
    packet.Success = success;
    packet.Money = money;
    EventBus.emit('NpcItemSellResult', packet.buffer);
  }

  afterEach(() => {
    if (Bag.pendingItemMove) Bag.rollbackItemMove();
    Bag.cancelPickedItem();
    Merchant.closeNpcShop();
    runInAction(() => {
      Hero.items[slot] = null;
      Hero.money = 0;
    });
  });

  it.each([1_999_999_999, limit - price])('credits the server-confirmed sale from %i Zen', balance => {
    prepareSale(balance);
    expect(sent).toContain(SellItemToNpcRequestPacket.Code);
    expect(Hero.money).toBe(balance);
    reply(true, balance + price);
    expect(Hero.money).toBe(balance + price);
    expect(Hero.items[slot]).toBeNull();
    expect(Bag.pendingItemMove).toBeNull();
  });

  it('restores the item and preserves the balance when the server refuses the sale', () => {
    const balance = limit - price + 1;
    prepareSale(balance);
    expect(sent).toContain(SellItemToNpcRequestPacket.Code);
    reply(false, 0);
    expect(Hero.money).toBe(balance);
    expect(Hero.items[slot]).toEqual(item);
  });

  it('accepts a lower server price even when the client estimate would overflow', () => {
    prepareSale(limit - 1);
    expect(sent).toContain(SellItemToNpcRequestPacket.Code);
    reply(true, limit);
    expect(Hero.money).toBe(limit);
    expect(Hero.items[slot]).toBeNull();
  });

  it.each([0, 1])('checks the offline sale when the result exceeds the limit by %i Zen', excess => {
    const balance = limit - price + excess;
    prepareSale(balance, true);
    expect(Hero.money).toBe(excess ? balance : limit);
    expect(Bag.pickedItem?.item ?? null).toEqual(excess ? item : null);
    expect(sent).not.toContain(SellItemToNpcRequestPacket.Code);
  });
});

// ReceiveTaxInfo (WSclient.cpp:11299-11316): OpenMU sends it on entering the world and on a change.
describe('the castle tax notification', () => {
  const notify = (type: number, rate: number) => {
    const p = CastleSiegeTaxRateNotificationPacket.createPacket();
    p.TaxType = type;
    p.TaxRate = rate;
    EventBus.emit('CastleSiegeTaxRateNotification', p.buffer);
  };

  it('sets the chaos machine tax and the store tax', () => {
    notify(CastleSiegeTaxTypeEnum.ChaosMachine, 3);
    expect(Economy.chaosTaxRate).toBe(3);
    notify(CastleSiegeTaxTypeEnum.Store, 5);
    Merchant.openNpcShop();
    expect(Merchant.npcShop?.taxRate).toBe(5);
    notify(CastleSiegeTaxTypeEnum.Store, 2);
    expect(Merchant.npcShop?.taxRate).toBe(2);
    Merchant.closeNpcShop();
  });
});

// UpdateSendMoveInterface (NewUISystem.cpp:2025), called from SendMove (ZzzInterface.cpp:1876).
describe('a walk', () => {
  it('closes the merchant and the inventory with it', () => {
    Merchant.openNpcShop();
    walk();
    expect(Merchant.npcShop).toBeNull();
    expect(MuWindows.isOpen('inventory')).toBe(false);
    expect(sent).toContain(CloseNpcRequestPacket.Code);
  });

  it('closes the vault and the inventory with it', () => {
    Economy.openVault();
    walk();
    expect(Economy.vaultOpen).toBe(false);
    expect(MuWindows.isOpen('inventory')).toBe(false);
  });

  it('cancels a trade', () => {
    Economy.openTrade({ name: 'Partner', level: 10, guildId: 0 });
    walk();
    expect(sent).toContain(TradeCancelPacket.Code);
  });

  it('closes both personal shop windows', () => {
    runInAction(() => {
      Economy.myShopOpen = true;
      Economy.browsing = { playerId: 1, playerName: 'Seller', shopName: 'Shop', items: [] };
    });
    walk();
    expect(Economy.myShopOpen).toBe(false);
    expect(Economy.browsing).toBeNull();
  });

  it('closes an NPC entry window and tells the server', () => {
    events.openBloodCastle();
    walk();
    expect(bloodCastleWindow().open).toBe(false);
    expect(sent).toContain(CloseNpcRequestPacket.Code);
  });

  it('leaves the chaos machine open', () => {
    Economy.openMix();
    walk();
    expect(Economy.mixOpen).toBe(true);
    Economy.closeMix(false);
  });
});

const npcWindow = (window: number) => {
  const p = NpcWindowResponsePacket.createPacket();
  p.Window = window;
  EventBus.emit('NpcWindowResponse', p.buffer);
};

// ReceiveTalk (WSclient.cpp:6446-6454): Lahap opens CGemIntegrationMsgBox and keeps the dialog open.
describe('Lahap', () => {
  it('opens the jewel combination menu', () => {
    npcWindow(NpcWindowResponseNpcWindowEnum.Lahap);
    expect(JewelMix.box).toBe('menu');
    expect(sent).not.toContain(CloseNpcRequestPacket.Code);
    JewelMix.exit();
  });
});

// ReceiveTalk 0x17 / 0x18 (WSclient.cpp:6503-6511): the Seed Master's and the Seed Researcher's menus.
describe('the seed NPCs', () => {
  it('open their menus and keep the dialog open', () => {
    npcWindow(NpcWindowResponseNpcWindowEnum.SeedMaster);
    expect(Economy.seedMenu).toBe('master');
    npcWindow(NpcWindowResponseNpcWindowEnum.SeedResearcher);
    expect(Economy.seedMenu).toBe('researcher');
    expect(sent).not.toContain(CloseNpcRequestPacket.Code);
  });
});
