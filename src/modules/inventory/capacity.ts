import { makeAutoObservable } from 'mobx';
import { InventoryConstants as Slots } from '@/core/inventoryConstants';

export const Capacity = new class {
  extensions = 0;
  extendedVault = false;
  constructor() { makeAutoObservable(this); }
  get bagRows() { return Slots.InventoryRows + this.extensions * Slots.RowsOfOneExtension; }
  get vaultRows() { return Slots.WarehouseRows * (this.extendedVault ? 2 : 1); }
  setInventory(count: number) { this.extensions = Math.min(Slots.MaximumNumberOfExtensions, Math.max(0, count)); }
  setVault(extended: boolean) { this.extendedVault = extended; }
}();
