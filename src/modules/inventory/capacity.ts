import { makeAutoObservable } from 'mobx';
import { InventoryConstants as Slots } from '@/core/inventoryConstants';

export const Capacity = new class {
  extensions = 0;
  extendedVault = false;
  constructor() { makeAutoObservable(this); }
  get bagRows() { return Slots.InventoryRows + this.extensions * Slots.RowsOfOneExtension; }
  // MekkaMU: the extension is a vault tab of its own (inventory/vaultTabs.ts), so every tab has the 15 rows.
  get vaultRows() { return Slots.WarehouseRows; }
  setInventory(count: number) { this.extensions = Math.min(Slots.MaximumNumberOfExtensions, Math.max(0, count)); }
  setVault(extended: boolean) { this.extendedVault = extended; }
}();
