import { describe, expect, it, vi } from 'vitest';
import { runInAction } from 'mobx';
import type { Item } from '@/ecs/world';

vi.hoisted(() => {
  const g = globalThis as Record<string, unknown>;
  g.location ??= { href: 'http://localhost/', search: '', hostname: 'localhost', protocol: 'http:' };
});

// Skills first: they keep the app import cycle in order (versions/shared/skills/readme.md).
await import('@versions/shared/skills/skillVisuals');
const { installNet } = await import('./net');
const { Hero } = await import('@/modules/hero');
const { Social } = await import('../social/social');
const { Economy } = await import('../economy/economy');
const { EventBus } = await import('@/core/eventBus');
const { CharacterInventoryPacket, PeriodItemInfoPacket, ConsumeItemWithEffectPacket, ItemAddedToInventoryPacket, ItemDurabilityChangedPacket, ItemPickUpRequestFailedPacket, ItemPickUpRequestFailedItemPickUpFailReasonEnum } = await import('@versions/shared/packets/ServerToClientPackets');
const { Bag } = await import('./state');
const { Session } = await import('../session');

installNet();

// ReceiveInventoryExtended (WSclient.cpp:1672-1683): the whole bag comes in one packet.
describe('CharacterInventory', () => {
  it('binds the server expiry to the equipped Panda', () => {
    const slot = 8;
    const previous = Hero.items[slot];
    try {
      runInAction(() => { Hero.items[slot] = { group: 13, num: 80, durability: 1 }; });
      const packet = PeriodItemInfoPacket.createPacket();
      packet.ItemSlot = slot;
      packet.ExpirationDate = 1_830_024_000;
      EventBus.emit('PeriodItemInfo', packet.buffer);
      expect(Hero.items[slot]?.expiresAt).toBe(1_830_024_000_000);
    } finally {
      runInAction(() => { Hero.items[slot] = previous; });
    }
  });


  it('empties the bag and the stall before filling them', () => {
    const left = { group: 0, id: 1 } as unknown as Item;
    runInAction(() => {
      Hero.items[12] = left;
      Economy.myShopItems[3] = left;
    });
    const p = CharacterInventoryPacket.createPacket(6); // header + count 0
    EventBus.emit('CharacterInventory', p.buffer);
    expect(Hero.items[12]).toBeNull();
    expect(Economy.myShopItems[3]).toBeNull();
  });
});

// EnableUse = 0 on the answer: ReceiveDurability's consumption flag (WSclient.cpp:7164-7167) and ReceiveHelperItem (:7190).
describe('the answer to a use', () => {
  const sent = vi.spyOn(Session, 'sendToGS').mockImplementation(() => {});
  const use = () => {
    sent.mockClear();
    Bag.consumeItemRequest(20);
    return sent.mock.calls.length;
  };

  it('lets the next use go at once after a durability change by consumption', () => {
    runInAction(() => (Session.isOffline = false));
    expect(use()).toBe(1);
    expect(use()).toBe(0);
    const p = ItemDurabilityChangedPacket.createPacket();
    p.InventorySlot = 20;
    p.Durability = 2;
    p.ByConsumption = false;
    EventBus.emit('ItemDurabilityChanged', p.buffer);
    expect(use()).toBe(0);
    p.ByConsumption = true;
    EventBus.emit('ItemDurabilityChanged', p.buffer);
    expect(use()).toBe(1);
  });

  it('lets the next use go at once after an item with an effect (Ale)', () => {
    expect(use()).toBe(0);
    const p = ConsumeItemWithEffectPacket.createPacket();
    p.EffectTimeInSeconds = 60;
    EventBus.emit('ConsumeItemWithEffect', p.buffer);
    expect(use()).toBe(1);
  });
});

describe('confirmed pickup notices', () => {
  it('records new items and merged stacks, and ignores unrelated durability changes', () => {
    const notice = vi.spyOn(Social, 'rewardMessage');
    const slot = 22;
    const previous = Hero.items[slot];
    try {
      const added = ItemAddedToInventoryPacket.createPacket(16);
      added.InventorySlot = slot;
      added.setItemData([1, 0, 1, 0, 0, 0xe0, 0, 255, 255, 255, 255, 255], 12);
      EventBus.emit('ItemAddedToInventory', added.buffer);
      expect(notice).toHaveBeenCalledTimes(1);
      const [item] = notice.mock.calls[0];
      expect(item).toMatch(/^\+ \[.+\]$/);

      const stacked = ItemPickUpRequestFailedPacket.createPacket();
      stacked.FailReason = ItemPickUpRequestFailedItemPickUpFailReasonEnum.ItemStacked;
      EventBus.emit('ItemPickUpRequestFailed', stacked.buffer);
      const changed = ItemDurabilityChangedPacket.createPacket();
      changed.InventorySlot = slot;
      changed.Durability = 3;
      EventBus.emit('ItemDurabilityChanged', changed.buffer);
      expect(notice).toHaveBeenLastCalledWith(`${item} ×2`);
      EventBus.emit('ItemDurabilityChanged', changed.buffer);
      expect(notice).toHaveBeenCalledTimes(2);
    } finally {
      runInAction(() => (Hero.items[slot] = previous));
      notice.mockRestore();
    }
  });
});

// Elpis' tray (OpenMU `Storages.Refinery`, wire byte 6) is the chaos machine's grid here.
describe('ItemMoved', () => {
  it('lands an item moved into Elpis\' tray in the mix grid', async () => {
    const { ItemMovedPacket } = await import('@versions/shared/packets/ServerToClientPackets');
    const { StorageKind } = await import('./itemStorage');
    const confirm = vi.spyOn(Bag, 'confirmItemMove').mockImplementation(() => {});
    const p = ItemMovedPacket.createPacket(12);
    p.TargetStorageType = 6;
    p.TargetSlot = 3;
    EventBus.emit('ItemMoved', p.buffer);
    expect(confirm).toHaveBeenCalledWith(3, expect.anything(), StorageKind.ChaosMachine);
    confirm.mockRestore();
  });
});
