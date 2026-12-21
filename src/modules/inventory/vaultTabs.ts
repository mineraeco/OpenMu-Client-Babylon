import { makeAutoObservable, runInAction } from 'mobx';
import { vaultTabRequest, vaultTabsRequest, type VaultTabsState } from '../hero/hunting';

/**
 * MekkaMU: the vault in tabs (`openmu/plugins/GameLogic/Hunting/Vault`). The main vault is the first tab; every Vault
 * Expansion Certificate of the WCoin shop adds one more, up to four. Choosing a tab makes the server send the open
 * vault again with that tab's items, so the window needs nothing else.
 */
export const VaultTabs = new class {
  owned = 0;
  maximum = 4;
  current: number | null = null;
  busy = false;
  constructor() { makeAutoObservable(this); }

  /** The vault tabs bought, plus the main vault. */
  get total() { return this.owned + 1; }

  private set(state: VaultTabsState | undefined) {
    if (!state) return;
    this.owned = state.owned;
    this.maximum = state.maximum;
    this.current = state.current;
  }

  /** Asks the server how many tabs the account has and which one the open vault shows. */
  async refresh(): Promise<void> {
    const state = await vaultTabsRequest().catch(() => undefined);
    runInAction(() => this.set(state));
  }

  /** Shows another tab in the open vault; 0 is the main vault. */
  async show(tab: number): Promise<void> {
    if (this.busy || tab === this.current || tab < 0 || tab > this.owned) return;
    this.busy = true;
    const answer = await vaultTabRequest(tab).catch(() => undefined);
    runInAction(() => {
      this.busy = false;
      this.set(answer?.vaultTabs);
    });
  }
}();
