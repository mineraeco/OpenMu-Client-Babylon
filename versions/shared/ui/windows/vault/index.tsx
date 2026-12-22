import { ItemShop } from '@/modules/item_shop';
import { Capacity } from '@/modules/inventory/capacity';
import { VaultTabs } from '@/modules/inventory/vaultTabs';
import { JewelMix } from '@/modules/chaos_mix/jewelMix';
import { InventorySort } from '@/modules/inventory/inventorySort';
import { useEffect } from 'react';
import { MuWindows } from '@/controllers/interface/windowManager';
import './style.less';
import { masterLevel } from '@/modules/skills/masterLevel';
import { i18n, t } from '@/i18n';
import { serverSetting } from '@/modules/servers/serverManifest';
import { observer } from 'mobx-react-lite';
import { Bag } from '@/modules/inventory';
import { Hero } from '@/modules/hero';
import { Economy, vaultOpenCost } from '@/modules/economy/economy';
import { StorageKind, isVaultBanned } from '@/modules/inventory/itemStorage';
import { MuSpriteFrame } from '@/controllers/interface/components/mu_sprite';
import { MuButton } from '@/controllers/interface/components/mu_button';
import { PlayerWindow } from '../_shared/playerWindow';
import { ItemGrid } from '../../components/item_grid';
import { ItemSearchBox, useItemSearch } from '@/controllers/interface/components/item_search';
import { BulkMove } from '@/modules/inventory/bulkMove';
import { QuickItemActions } from '@/modules/inventory/quickItemActions';
import { isJewel, isPackedJewel, itemDef } from '@/controllers/item_rules';

import { goldColor } from '@/controllers/item_rules';
import {
  BUTTON_FRAMES,
  BUTTON_HEIGHT,
  BUTTON_WIDTH,
  BUTTON_Y,
  COLUMNS,
  COMMUNITY_VAULT_WIDTH,
  DEPOSIT_BUTTON_X,
  DEPOSIT_SPRITE,
  DEPOSIT_TOOLTIP,
  FEE_LABEL,
  FEE_LABEL_X,
  FEE_TEXT_Y,
  BULK_WIDTH,
  GRID_X,
  GRID_Y,
  SEARCH_WIDTH,
  SEARCH_X,
  SEARCH_Y,
  HEAD_CLOSE_HEIGHT,
  HEAD_CLOSE_WIDTH,
  HEAD_CLOSE_X,
  HEAD_CLOSE_Y,
  LOCKED_SPRITE,
  LOCK_BUTTON_X,
  LOCK_TOOLTIP,
  MONEY_HEIGHT,
  MONEY_SPRITE,
  MONEY_TEXT_RIGHT,
  MONEY_TEXT_Y,
  MONEY_WIDTH,
  MONEY_X,
  MONEY_Y,
  ROWS,
  TITLE,
  TITLE_LOCKED,
  TITLE_UNLOCKED,
  TITLE_Y,
  UNLOCKED_SPRITE,
  WITHDRAW_BUTTON_X,
  WITHDRAW_SPRITE,
  WITHDRAW_TOOLTIP,
} from './layout';

const WINDOW_ID = 'vault';

/**
 * `CNewUIStorageInventory`: the warehouse. Items cross by drag or by the
 * right click that shuttles them (`ProcessStorageItemAutoMove`); the two
 * money buttons open the zen prompts and the padlock the pin ones.
 */
export const Vault = observer(() => {
  const search = useItemSearch();
  const open = Economy.vaultOpen;
  // MekkaMU: the server opens the main vault; the tabs come with it (inventory/vaultTabs.ts).
  useEffect(() => { if (open) void VaultTabs.refresh(); }, [open]);

  if (!open) return null;

  const picked = Bag.pickedItem;
  const banned = !!picked && isVaultBanned(picked.item);
  const locked = Economy.vaultLocked;

  const fee = vaultOpenCost(
    Hero.level,
    masterLevel(),
    locked
  );

  /**
   * `SendRequestItemToMyInven`: a locked vault asks for the pin before it
   * lets anything out, instead of sending a move the server would refuse.
   */
  const unlock = () => {
    if (Economy.vaultUsable) return true;
    Economy.openPrompt({ kind: 'vault-unlock' });
    return false;
  };

  // The original parks each item window left of the last one.
  const community = serverSetting('communityHud');
  const column = (community ? 0 : 1) + (MuWindows.isOpen('inventory') ? 1 : 0) + (MuWindows.isOpen('character_info') ? 1 : 0);

  const depositJewels = () => {
    if (!unlock()) return;
    BulkMove.start(StorageKind.Inventory, StorageKind.Vault, item => {
      const def = itemDef(item.group, item.num);
      return isPackedJewel(item.group, item.num) || (!!def && isJewel(def));
    });
  };
  const pinPrompt = locked ? (Economy.vaultUnlocked ? 'vault-remove-pin' : 'vault-unlock') : 'vault-set-pin';

  return (
    <PlayerWindow
      community={community}
      width={COMMUNITY_VAULT_WIDTH}
      height={community ? 426 : 460}
      pair={MuWindows.isOpen('inventory') ? { other: 'inventory', side: 'left' } : undefined}
      id={WINDOW_ID}
      className="vault"
      column={column}
      label={t(TITLE)}
      onClose={() => Economy.closeVault()}
    >
      {community ? <div className="vault-tools" data-no-drag>
        <ItemSearchBox search={search} left={0} top={0} width={COLUMNS * 20} />
      </div> : <>
        <div
          className={`window-title${locked ? ' locked' : ''}`}
          style={{ top: TITLE_Y }}
        >
          {`${t(TITLE)} (${t(locked ? TITLE_LOCKED : TITLE_UNLOCKED)})`}
        </div>

        <div
          className="head-close"
          data-no-drag="true"
          style={{
            left: HEAD_CLOSE_X,
            top: HEAD_CLOSE_Y,
            width: HEAD_CLOSE_WIDTH,
            height: HEAD_CLOSE_HEIGHT,
          }}
          onClick={() => Economy.closeVault()}
        />

        <ItemSearchBox search={search} left={SEARCH_X} top={SEARCH_Y} width={SEARCH_WIDTH} />

        {/* Everything the chaos machine eats, out of the way in one click. */}
        <div
          className="vault-bulk"
          data-no-drag="true"
          title={t('vault.depositJewelsHint')}
          style={{ left: SEARCH_X + SEARCH_WIDTH + 4, top: SEARCH_Y, width: BULK_WIDTH }}
          onClick={depositJewels}
        >
          {t('vault.depositJewels')}
        </div>

      </>}

      {/* MekkaMU: the main vault and the tabs bought in the WCoin shop, five in all; a locked one opens the shop. */}
      {community && <div className="vault-tabs" role="tablist" aria-label={t(TITLE)} data-no-drag>
        {Array.from({ length: VaultTabs.maximum + 1 }, (_, tab) => tab <= VaultTabs.owned
          ? <button key={tab} type="button" role="tab" aria-selected={(VaultTabs.current ?? 0) === tab} disabled={VaultTabs.busy}
            title={t('vault.tab', { tab: tab + 1 })} onClick={() => void VaultTabs.show(tab)}>{tab + 1}</button>
          : <button key={tab} type="button" className="locked" title={t('vault.buyTab')}
            onClick={() => { Economy.closeVault(); ItemShop.openExpansion(163); }}>+</button>)}
      </div>}

      {/* MekkaMU: every tab has its 15 rows, shown whole. */}
      <div data-no-drag style={{ position: 'absolute', left: community ? 'var(--vault-items-left)' : GRID_X, top: community ? 102 : GRID_Y, width: COLUMNS * 20 + 12, height: ROWS * 20 + (community ? 4 : 0), overflowY: 'hidden', overflowX: 'hidden', scrollbarWidth: 'thin' }}>
      <div style={{ position: 'relative', height: Capacity.vaultRows * 20 }}>
      <ItemGrid
        frame={!community}
        items={Economy.vaultItems}
        columns={COLUMNS}
        rows={Capacity.vaultRows}
        left={0}
        top={0}
        disabled={!!Bag.pendingItemMove}
        dropTint={picked ? (banned ? 'ban' : 'ok') : 'none'}
        dimmed={search.active ? item => !search.matches(item) : undefined}
        onPick={square => {
          if (!unlock()) return;
          Bag.pickItem(StorageKind.Vault, square);
        }}
        onPlace={square => Bag.placePickedItem(square, StorageKind.Vault)}
        onUse={square => {
          if (!unlock()) return;
          Bag.autoMoveItem(StorageKind.Vault, square, StorageKind.Inventory);
        }}
        onQuickAction={square => {
          if (!unlock()) return;
          QuickItemActions.toInventory(StorageKind.Vault, square);
        }}
      /></div></div>

      {community ? <aside className="vault-actions" data-no-drag>
        <div className="vault-balance"><span>{t('common.zen')}</span><strong>{Economy.vaultMoney.toLocaleString(i18n.language)}</strong></div>
        <button type="button" onClick={() => Economy.openPrompt({ kind: 'vault-deposit' })}>{t(DEPOSIT_TOOLTIP)}</button>
        <button type="button" onClick={() => Economy.openPrompt({ kind: 'vault-withdraw' })}>{t(WITHDRAW_TOOLTIP)}</button>
        <small>{t(FEE_LABEL)} · {fee.toLocaleString(i18n.language)}</small>
        <div className="vault-security"><span>{t(locked ? TITLE_LOCKED : TITLE_UNLOCKED)}</span>
          <button type="button" onClick={() => Economy.openPrompt({ kind: pinPrompt })}>{t('prompt.pin')}</button>
        </div>
        <button type="button" title={t('vault.depositJewelsHint')} onClick={depositJewels}>{t('vault.depositJewels')}</button>
        {/* MekkaMU: the vault's jewels and packs into the fewest packs (owner, 22 December 2026). */}
        <button type="button" title={t('jewelGroup.hint')} onClick={() => { if (unlock()) void JewelMix.group('vault'); }}>{t('jewelGroup.button')}</button>
        {/* MekkaMU: the bag's arrange, for the open tab of the vault (owner, 22 December 2026). */}
        <button type="button" onClick={() => { if (unlock()) InventorySort.start(StorageKind.Vault); }}>{t('vault.sort')}</button>
        {VaultTabs.owned < VaultTabs.maximum && <button type="button" onClick={() => { Economy.closeVault(); ItemShop.openExpansion(163); }}>{t('inventory.expand')}</button>}
      </aside> : <>
        <MuSpriteFrame
          file={MONEY_SPRITE}
          width={MONEY_WIDTH}
          height={MONEY_HEIGHT}
          style={{ position: 'absolute', left: MONEY_X, top: MONEY_Y }}
        />
        <div
          className="vault-money"
          style={{
            right: 190 - MONEY_TEXT_RIGHT,
            top: MONEY_TEXT_Y,
            color: goldColor(Economy.vaultMoney),
          }}
        >
          {Economy.vaultMoney.toLocaleString('en-US')}
        </div>

        <div className="vault-fee-label" style={{ left: FEE_LABEL_X, top: FEE_TEXT_Y }}>
          {t(FEE_LABEL)}
        </div>
        <div
          className="vault-fee"
          style={{ right: 190 - MONEY_TEXT_RIGHT, top: FEE_TEXT_Y }}
        >
          {fee.toLocaleString('en-US')}
        </div>

        <div
          className="window-button"
          data-no-drag="true"
          style={{ left: DEPOSIT_BUTTON_X, top: BUTTON_Y }}
        >
          <MuButton
            file={DEPOSIT_SPRITE}
            width={BUTTON_WIDTH}
            height={BUTTON_HEIGHT}
            frames={BUTTON_FRAMES}
            onClick={() => Economy.openPrompt({ kind: 'vault-deposit' })}
          >
            <span className="button-tooltip">{t(DEPOSIT_TOOLTIP)}</span>
          </MuButton>
        </div>

        <div
          className="window-button"
          data-no-drag="true"
          style={{ left: WITHDRAW_BUTTON_X, top: BUTTON_Y }}
        >
          <MuButton
            file={WITHDRAW_SPRITE}
            width={BUTTON_WIDTH}
            height={BUTTON_HEIGHT}
            frames={BUTTON_FRAMES}
            onClick={() => Economy.openPrompt({ kind: 'vault-withdraw' })}
          >
            <span className="button-tooltip">{t(WITHDRAW_TOOLTIP)}</span>
          </MuButton>
        </div>

        {}
        <div
          className="window-button"
          data-no-drag="true"
          style={{ left: LOCK_BUTTON_X, top: BUTTON_Y }}
        >
          <MuButton
            file={locked ? LOCKED_SPRITE : UNLOCKED_SPRITE}
            width={BUTTON_WIDTH}
            height={BUTTON_HEIGHT}
            frames={BUTTON_FRAMES}
            onClick={() => Economy.openPrompt({ kind: pinPrompt })}
          >
            <span className="button-tooltip">{t(LOCK_TOOLTIP)}</span>
          </MuButton>
        </div>
      </>}
    </PlayerWindow>
  );
});
