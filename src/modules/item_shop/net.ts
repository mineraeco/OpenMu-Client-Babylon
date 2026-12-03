import { reaction, runInAction } from 'mobx';
import { EventBus } from '@/core/eventBus';
import { Session } from '../session';
import {
  CashShopOpenStateResponsePacket, CashShopPointInfoPacket, CashShopItemBuyResultPacket,
  CashShopScriptVersionPacket, CashShopStorageItemConsumeResultPacket,
  CashShopStorageItemPacket, CashShopStorageListResponsePacket,
} from '@versions/shared/packets/ServerToClientPackets';
import { Hero } from '../hero/state';
import { ItemShop } from './state';

export function installNet(): void {
  reaction(() => Session.gsSocket, () => { ItemShop.reset(); ItemShop.setScript(''); });
  EventBus.on('CashShopScriptVersion', data => {
    const v = new CashShopScriptVersionPacket(data);
    ItemShop.setScript(`${v.SaleZone}.${v.Year}.${v.YearId}`);
  });
  EventBus.on('CashShopOpenStateResponse', data => ItemShop.permission(new CashShopOpenStateResponsePacket(data).IsAllowed));
  EventBus.on('CashShopPointInfo', data => {
    if (!ItemShop.allowed) return;
    const p = new CashShopPointInfoPacket(data);
    runInAction(() => {
      ItemShop.balances = [p.WCoinC, p.WCoinP, p.GoblinPoints];
      Hero.wcoin = p.WCoinC;
    });
  });
  EventBus.on('CashShopItemBuyResult', data => ItemShop.result('buy', new CashShopItemBuyResultPacket(data).Result));
  EventBus.on('CashShopStorageItemConsumeResult', data => ItemShop.result('claim', new CashShopStorageItemConsumeResultPacket(data).Result));
  EventBus.on('CashShopStorageListResponse', data => {
    if (!ItemShop.allowed) return;
    const p = new CashShopStorageListResponsePacket(data);
    runInAction(() => { ItemShop.storage = []; ItemShop.expectedStorageItems = p.PageItemCount; ItemShop.page = Math.max(1, p.PageIndex); ItemShop.pages = Math.max(1, p.TotalPages); });
  });
  EventBus.on('CashShopStorageItem', data => {
    if (!ItemShop.allowed) return;
    const p = new CashShopStorageItemPacket(data);
    runInAction(() => { ItemShop.storage.push({ slot: p.StorageIndex, priceId: p.PriceSequence, product: p.ProductSequence }); });
  });
}
