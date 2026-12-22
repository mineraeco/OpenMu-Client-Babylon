import { toggleWardrobe, wardrobeState } from '@/modules/hero/wardrobe';
import { ItemShop } from '@/modules/item_shop';
import { InventoryConstants } from '@/core/inventoryConstants';
import { DurabilityBar } from './durabilityBar';
import { Capacity } from '@/modules/inventory/capacity';
import { serverSetting } from '@/modules/servers/serverManifest';
import { COMMUNITY_VAULT_WIDTH } from '../vault/layout';
import { ExpansionBuy, ExpansionShortcut, ExpansionWindow, EXTENSION_HEIGHT } from './expansionWindow';
import { COMMUNITY_MIX_WIDTH } from '../chaos_machine/layout';
import { PlayerWindow } from '../_shared/playerWindow';
import { MuWindows } from '@/controllers/interface/windowManager';
import { isKey, actionOfKey } from '@/controllers/interface/keyBindings';
import { i18n, t } from '@/i18n';
import { uiClick } from '@/controllers/sound/sfx';
import './style.less';
import { observer } from 'mobx-react-lite';
import { Merchant } from '@/modules/npc_shop';
import { Bag } from '@/modules/inventory';
import { canStackInventoryItem } from '@/modules/inventory/potionStack';
import { Session } from '@/modules/session';
import { Hero } from '@/modules/hero';
import { Ecs } from '@/ecs/current';
import { Economy } from '@/modules/economy/economy';
import { JewelMix } from '@/modules/chaos_mix/jewelMix';
import { events } from '@/modules/events';
import { ItemIcon } from '@/controllers/interface/components/item_icon';
import { ItemTooltip } from '../../components/item_tooltip';
import { useHoverRelease } from '../../components/item_grid/hoverRelease';
import { useEventBus } from '@/controllers/interface/hooks';
import { Item } from '@/ecs/world';
import {
  GridSquares,
  occupancyStamp,
  usedMask,
} from '../../components/item_grid';
import { StackNumber } from '../../components/item_grid/stackNumber';
import { ItemsDatabase } from '@versions/shared/items/itemsDatabase';
import {
  goldColor,
  equipDestination,
  isEquipable,
} from '@/controllers/item_rules';
import {
  ITEM_HOTKEY_CODES,
  canRegisterItemHotkey,
} from '@/modules/inventory/itemHotkeys';
import { isUpgradeJewel } from '@/modules/inventory/jewelUpgrade';
import { InventorySort } from '@/modules/inventory/inventorySort';
import { QuickItemActions } from '@/modules/inventory/quickItemActions';
import { StorageKind } from '@/modules/inventory/itemStorage';
import { useEffect, useMemo, useRef, useState } from 'react';
import { MuSpriteFrame } from '@/controllers/interface/components/mu_sprite';
import { MuButton } from '@/controllers/interface/components/mu_button';
import { MuTableFrame } from '@/controllers/interface/components/mu_window';
import { playUiSound } from '@/controllers/sound/sfx';
import { INVENTORY_QUEST, quests } from '@/modules/quests';
import {
  BUTTON_FRAMES,
  BUTTON_HEIGHT,
  BUTTON_WIDTH,
  BUTTON_Y,
  COLUMNS,
  EQUIPMENT_SLOTS,
  EXIT_BUTTON_X,
  EXIT_SPRITE,
  EXIT_TOOLTIP,
  EXPAND_BUTTON_X,
  EXPAND_SPRITE,
  EXPAND_TOOLTIP,
  FIRST_SLOT,
  GRID_FRAME_HEIGHT,
  GRID_FRAME_WIDTH,
  GRID_FRAME_X,
  GRID_FRAME_Y,
  HEAD_CLOSE_HEIGHT,
  HEAD_CLOSE_WIDTH,
  HEAD_CLOSE_X,
  HEAD_CLOSE_Y,
  GRID_X,
  GRID_Y,
  MONEY_HEIGHT,
  MONEY_SPRITE,
  MONEY_TEXT_X,
  MONEY_TEXT_Y,
  MONEY_WIDTH,
  MONEY_X,
  MONEY_Y,
  REPAIR_BUTTON_X,
  REPAIR_SPRITE,
  REPAIR_TOOLTIP,
  ROWS,
  SHOP_BUTTON_X,
  SHOP_SPRITE,
  SHOP_TOOLTIP,
  SQUARE,
  SQUARES,
  TITLE,
  TITLE_Y,
} from './layout';

const WINDOW_ID = 'inventory';

function itemSize(item: Item): { w: number; h: number } {
  const config = ItemsDatabase.getItem(item.group, item.num);
  return { w: config?.X ?? 1, h: config?.Y ?? 1 };
}

type Placed = {
  slot: number;
  item: Item;
  column: number;
  row: number;
  w: number;
  h: number;
};

function buildOccupancy(items: (Item | null)[], first: number, rows: number) {
  const squares: (Placed | null)[] = new Array(rows * COLUMNS).fill(null);
  const placed: Placed[] = [];

  for (let square = 0; square < rows * COLUMNS; square++) {
    const slot = first + square;
    const item = items[slot];
    if (!item) continue;

    const column = square % COLUMNS;
    const row = (square - column) / COLUMNS;
    const { w, h } = itemSize(item);

    const entry: Placed = { slot, item, column, row, w, h };
    placed.push(entry);

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (column + x >= COLUMNS || row + y >= rows) continue;
        squares[square + y * COLUMNS + x] = entry;
      }
    }
  }

  return { squares, placed };
}

function canPlace(
  squares: (Placed | null)[],
  column: number,
  row: number,
  w: number,
  h: number,
  stackSource?: Item
): boolean {
  if (column < 0 || row < 0) return false;
  if (column + w > COLUMNS || row + h > squares.length / COLUMNS) return false;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const occupied = squares[(row + y) * COLUMNS + column + x];
      if (occupied && !(stackSource && canStackInventoryItem(stackSource, occupied.item))) return false;
    }
  }

  return true;
}

function targetSquareAt(
  offsetX: number,
  offsetY: number,
  w: number,
  h: number
): { column: number; row: number } {
  const x = offsetX - ((w - 1) * SQUARE) / 2;
  const y = offsetY - ((h - 1) * SQUARE) / 2;

  return { column: Math.floor(x / SQUARE), row: Math.floor(y / SQUARE) };
}

const POTION_GROUP = 14;

/** Invitation to Santa Village (13/66): each use warps the hero there. */
const isSantaInvitation = (item: Item): boolean => item.group === 13 && item.num === 66;

function isConsumable(item: Item): boolean {
  if (isSantaInvitation(item)) return true;
  if (item.group !== POTION_GROUP) return false;

  const n = item.num;
  return (n >= 0 && n <= 10) || (n >= 35 && n <= 40);
}

const EquipmentSlot = observer(
  ({
    slot,
    x,
    y,
    width,
    height,
    sprite,
    item,
    spin,
    onHover,
  }: {
    slot: number;
    x: number;
    y: number;
    width: number;
    height: number;
    sprite: string;
    item: Item | null;
    /** Under the cursor with nothing held: it turns (RenderItem3D's `Select`). */
    spin: boolean;
    onHover: (info: HoverInfo | null) => void;
  }) => {
    const picked = Bag.pickedItem;

    const fits = !!picked && isEquipable(slot, picked.item) && !item;
    const blocked = !!picked && !fits;

    return (
      <div
        className={`equipment-slot${fits ? ' can-equip' : ''}${
          blocked ? ' blocked' : ''
        }`}
        data-no-drag="true"
        style={{ left: x, top: y, width, height }}
        onPointerEnter={event =>
          onHover(item ? { item, slot, x: event.clientX, y: event.clientY } : null)
        }
        onPointerLeave={() => onHover(null)}
        onPointerDown={event => {
          if (event.button !== 0) return;
          event.stopPropagation();

          if (!picked) {
            // REPAIR_MODE_ON (NewUIMyInventory.cpp:1415): the click repairs.
            if (Merchant.repairMode) {
              if (item) Merchant.repairItemRequest(slot);
              return;
            }
            if (item) Bag.pickInventoryItem(slot);
            return;
          }

          // A jewel dropped on worn gear: ApplyJewels explains why not
          // (OpenMU only upgrades items lying in the grid).
          if (item && isUpgradeJewel(picked.item)) {
            Bag.applyPickedJewel(slot);
            return;
          }

          if (item) return;
          if (!isEquipable(slot, picked.item)) return;

          Bag.placePickedItem(slot);
        }}
      >
        <MuSpriteFrame
          file={sprite}
          width={width}
          height={height}
          className="equipment-slot-back"
        />
        {!!item && (
          <span className="equipment-slot-item">
            <ItemIcon item={item} spin={spin} equipped />
            <DurabilityBar item={item} />
          </span>
        )}
      </div>
    );
  }
);

type HoverInfo = { item: Item; slot: number; x: number; y: number };

/** V stays a second inventory key unless the user binds it elsewhere. */
const ALT_HOT_KEY = 'KeyV';

const ITEM_HOT_KEYS = ITEM_HOTKEY_CODES;

type InventoryGridProps = {
  first: number;
  rows: number;
  left: number;
  top: number;
  hover: HoverInfo | null;
  setHover: React.Dispatch<React.SetStateAction<HoverInfo | null>>;
};

const InventoryGrid = observer(function InventoryGrid({ first, rows, left, top, hover, setHover }: InventoryGridProps) {
  const playerData = Hero;
  const gridRef = useRef<HTMLDivElement>(null);

  const [target, setTarget] = useState<{ column: number; row: number } | null>(null);
  const picked = Bag.pickedItem;
  const pickedSize = picked ? itemSize(picked.item) : null;

  const stamp = occupancyStamp(playerData.items, first, rows * COLUMNS);
  const { squares, placed } = useMemo(
    () => buildOccupancy(playerData.items, first, rows),
    // `stamp` stands in for the item contents.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [playerData.items, stamp, first, rows]
  );
  const used = useMemo(() => usedMask(squares), [squares]);
  // The handlers read the latest occupancy without being recreated.
  const latest = useRef({ squares, pickedSize });
  latest.current = { squares, pickedSize };

  useEffect(() => {
    if (!picked) {
      setTarget(null);
      return;
    }

    const onMove = (event: PointerEvent) => {
      const size = latest.current.pickedSize;
      const grid = gridRef.current;
      if (!size || !grid) return;
      const rect = grid.getBoundingClientRect();
      const scale = rect.width / (COLUMNS * SQUARE);
      let next: { column: number; row: number } | null = null;
      if (
        scale &&
        event.clientX >= rect.left &&
        event.clientX < rect.right &&
        event.clientY >= rect.top &&
        event.clientY < rect.bottom
      ) {
        next = targetSquareAt(
          (event.clientX - rect.left) / scale,
          (event.clientY - rect.top) / scale,
          size.w,
          size.h
        );
      }
      setTarget(current =>
        current === next ||
        (current && next && current.column === next.column && current.row === next.row)
          ? current
          : next
      );
    };

    window.addEventListener('pointermove', onMove, { passive: true });
    return () => window.removeEventListener('pointermove', onMove);
  }, [!!picked]);

  const gridPoint = (clientX: number, clientY: number) => {
    const rect = gridRef.current?.getBoundingClientRect();
    if (!rect) return null;

    const scale = rect.width / (COLUMNS * SQUARE);
    if (!scale) return null;

    return {
      rect,
      x: (clientX - rect.left) / scale,
      y: (clientY - rect.top) / scale,
    };
  };

  const targetFor = (clientX: number, clientY: number) => {
    if (!pickedSize) return null;

    const point = gridPoint(clientX, clientY);
    if (!point) return null;

    const { rect } = point;

    if (
      clientX < rect.left ||
      clientX >= rect.right ||
      clientY < rect.top ||
      clientY >= rect.bottom
    ) {
      return null;
    }

    return targetSquareAt(point.x, point.y, pickedSize.w, pickedSize.h);
  };

  const stackSource = !Session.isOffline && picked?.fromStorage === StorageKind.Inventory ? picked.item : undefined;
  const targetOk =
    !!target &&
    !!pickedSize &&
    canPlace(squares, target.column, target.row, pickedSize.w, pickedSize.h, stackSource);

  const squareAt = (clientX: number, clientY: number) => {
    const point = gridPoint(clientX, clientY);
    if (!point) return -1;

    const column = Math.floor(point.x / SQUARE);
    const row = Math.floor(point.y / SQUARE);

    if (column < 0 || column >= COLUMNS || row < 0 || row >= rows) return -1;
    return row * COLUMNS + column;
  };

  const onGridPointerDown = (event: React.PointerEvent) => {
    if (event.button !== 0) return;

    if (picked && pickedSize) {
      // ApplyJewels (NewUIMyInventory.cpp:2055): a carried jewel clicked on
      // an occupied square is used on that item instead of moved.
      if (isUpgradeJewel(picked.item)) {
        const square = squareAt(event.clientX, event.clientY);
        const entry = square >= 0 ? squares[square] : null;
        if (entry && (picked.fromStorage !== StorageKind.Inventory || entry.slot !== picked.fromSlot)) {
          if (Bag.applyPickedJewel(entry.slot)) return;
        }
      }

      const at = targetFor(event.clientX, event.clientY);
      if (!at) return;

      if (at.column < 0 || at.row < 0) return;

      const toSlot = first + at.row * COLUMNS + at.column;

      if (picked.fromStorage === StorageKind.Inventory && toSlot === picked.fromSlot) {
        Bag.cancelPickedItem();
        return;
      }

      if (canPlace(squares, at.column, at.row, pickedSize.w, pickedSize.h, stackSource)) {
        Bag.placePickedItem(toSlot);
      }
      return;
    }

    const square = squareAt(event.clientX, event.clientY);
    if (square < 0) return;

    const entry = squares[square];
    if (!entry) return;

    // REPAIR_MODE_ON (NewUIMyInventory.cpp:1520): the click repairs instead.
    if (Merchant.repairMode) {
      Merchant.repairItemRequest(entry.slot);
      return;
    }

    if (event.ctrlKey) {
      QuickItemActions.fromInventory(entry.slot);
      return;
    }

    Bag.pickInventoryItem(entry.slot);
  };

  const onGridContextMenu = (event: React.MouseEvent) => {
    event.preventDefault();

    // Right button puts the hammer down.
    if (Merchant.repairMode) {
      Merchant.toggleRepairMode();
      return;
    }

    if (picked) {
      Bag.cancelPickedItem();
      return;
    }

    const square = squareAt(event.clientX, event.clientY);
    if (square < 0) return;

    const entry = squares[square];
    if (!entry) return;

    // `ProcessMyInvenItemAutoMove` (NewUIStorageInventory.cpp:400): with a
    // storage window open the right click shuttles the item into it instead
    // of equipping or drinking it.
    const target = Economy.autoMoveTarget;
    if (target !== null) {
      // The chaos machine only takes a mix source, while ready (NewUIMixInventory.cpp:1027-1037).
      if (target === StorageKind.ChaosMachine && !Economy.mixAccepts(entry.item)) return;
      Bag.autoMoveItem(StorageKind.Inventory, entry.slot, target);
      return;
    }

    // Ours (`jewelBundling`): a single jewel asks to be bundled, a packed one to be unbundled.
    if (JewelMix.askBundle(entry.slot) || JewelMix.askUnbundle(entry.slot)) return;

    // Event tickets ask the server for the opening state instead of being
    // drunk (NewUIMyInventory.cpp: SendMiniGameOpeningStateRequest).
    if (events.useTicket(entry.slot, entry.item)) return;

    // Orbs, scrolls and crystals are read, not drunk
    // (NewUIMyInventory.cpp:1865): the skill is learned when the hero
    // qualifies, otherwise the reason is said.
    if (Bag.learnSkillItem(entry.slot)) return;

    if (isConsumable(entry.item)) {
      Bag.consumeItemRequest(entry.slot);
      return;
    }

    const destination = equipDestination(entry.item, playerData.items);
    if (destination < 0) return;

    Bag.pickInventoryItem(entry.slot);
    Bag.placePickedItem(destination);
  };

  return (
      <div
        ref={gridRef}
        className={`inventory-items${Bag.pendingItemMove ? ' busy' : ''}`}
        data-no-drag="true"
        style={{
          left,
          top,
          width: COLUMNS * SQUARE,
          height: rows * SQUARE,
        }}
        onPointerDown={onGridPointerDown}
        onContextMenu={onGridContextMenu}
        onPointerMove={event => {
          // State only moves when the hovered *item* changes, not per event.
          const square = squareAt(event.clientX, event.clientY);
          const entry = square >= 0 ? squares[square] : null;
          setHover(current => {
            if (!entry) return current === null ? current : null;
            if (current && current.item === entry.item) return current;
            return { item: entry.item, slot: entry.slot, x: event.clientX, y: event.clientY };
          });
        }}
        onPointerLeave={() => setHover(null)}
      >
        <GridSquares
          columns={COLUMNS}
          rows={rows}
          used={used}
          hovered=""
          squareClass="inventory-square"
        />

        {placed.map(entry => (
          <div
            key={entry.slot}
            className="inventory-item"
            style={{
              left: entry.column * SQUARE,
              top: entry.row * SQUARE,
              width: entry.w * SQUARE,
              height: entry.h * SQUARE,
            }}
          >
            <ItemIcon item={entry.item} spin={!picked && hover?.item === entry.item} />
            <StackNumber item={entry.item} width={entry.w * SQUARE} />
          </div>
        ))}

        {!!target && !!pickedSize && (
          <div
            className={`drop-target${targetOk ? '' : ' warning'}`}
            style={{
              left: target.column * SQUARE,
              top: target.row * SQUARE,
              width: pickedSize.w * SQUARE,
              height: pickedSize.h * SQUARE,
            }}
          />
        )}

      </div>

  );
});

export const Inventory = observer(() => {
  const [extensionMinimized, setExtensionMinimized] = useState(false);
  const playerData = Hero;
  const picked = Bag.pickedItem;
  const [hover, setHover] = useState<HoverInfo | null>(null);
  const hoverArea = useRef(null);
  useHoverRelease(hover !== null, !!Bag.pendingItemMove, setHover, hoverArea, '.equipment-slot, .inventory-items');

  useEventBus('keyPressed', key => {
    if (
      isKey('inventory', key) ||
      (key === ALT_HOT_KEY && !actionOfKey(key))
    ) {
      MuWindows.setOpen('inventory', !MuWindows.isOpen('inventory'));
      // NewUIHotKey.cpp:198-203.
      playUiSound('click');
    }

    // The grid packs itself top-left, kind by kind; a second press stops a
    // run that is still going.
    // MekkaMU: on the community HUD the S of the spots never arranges; the bag has a button (owner, 22 December 2026).
    if (isKey('sortInventory', key) && MuWindows.isOpen('inventory') && !(serverSetting('communityHud') && isKey('spots', key))) {
      InventorySort.start();
    }

    // NewUIMyInventory.cpp:578: L toggles self-repair (level 50+), only
    // while no shop is open.
    if (isKey('repair', key) && MuWindows.isOpen('inventory') && !Merchant.npcShop) {
      Merchant.toggleRepairMode();
    }

    // NewUIMyInventory.cpp:622: Ctrl+Q/W/E/R over a potion binds that bar slot, on a version
    // whose slots bind; `Bag.setItemHotkey` asks the same rule as the bar (`canBindItemHotkey`).
    const bind = ITEM_HOT_KEYS.indexOf(key);
    if (bind >= 0 && MuWindows.isOpen('inventory') && hover) {
      const keys = Ecs.world?.keyboardInput.pressedKeys;
      const ctrl = !!keys && (keys.has('ControlLeft') || keys.has('ControlRight'));
      if (ctrl && canRegisterItemHotkey(hover.item)) {
        Bag.setItemHotkey(bind, hover.item);
      }
    }
  });

  const open = MuWindows.isOpen('inventory');
  const community = open && serverSetting('communityHud');
  // OpenningProcess (NewUIMyInventory.cpp:821-828).
  useEffect(() => {
    if (open) quests.clientAction(INVENTORY_QUEST);
  }, [open]);

  if (!open) {
    return null;
  }


  // MekkaMU: the + that buys a row of the bag sits by the X while the bag has no extension, then under the last unlocked
  // row of the extension window, until all four are bought (owner, 22 December 2026).
  const canExpand = community && Capacity.extensions < InventoryConstants.MaximumNumberOfExtensions;
  const buyExtension = () => { if (Economy.vaultOpen) Economy.closeVault(); ItemShop.openExpansion(162); };

  const actions = [
    // MekkaMU: the community bar shows the repair as a hammer drawn in the line of the bag icon (owner, 21-22 December 2026).
    { x: REPAIR_BUTTON_X, file: REPAIR_SPRITE, label: community ? <i className="inventory-repair-icon" aria-hidden="true" /> : t('shop.repair'), className: 'inventory-repair', tooltip: t(REPAIR_TOOLTIP), disabled: !Merchant.canRepair, checked: Merchant.repairMode, onClick: () => Merchant.toggleRepairMode() },
    { x: SHOP_BUTTON_X, file: SHOP_SPRITE, label: community ? <i className="inventory-shop-icon" aria-hidden="true" /> : t(SHOP_TOOLTIP), className: 'inventory-shop', tooltip: t(SHOP_TOOLTIP), checked: Economy.myShopOpen, onClick: () => Economy.toggleMyShop() },
    { x: EXPAND_BUTTON_X, file: EXPAND_SPRITE, label: '+', className: 'inventory-expand', tooltip: t(EXPAND_TOOLTIP), disabled: !community || Capacity.extensions >= InventoryConstants.MaximumNumberOfExtensions, onClick: buyExtension },
  ];

  function closeInventory() {
    if (MuWindows.isOpen('inventory')) {
      MuWindows.setOpen('inventory', false);
      playUiSound('click');
    }
  }

  return (<>
    <PlayerWindow
      community={community}
      pair={Economy.vaultOpen || Economy.mixOpen ? { other: Economy.vaultOpen ? 'vault' : 'chaos-machine', side: 'right', width: Economy.vaultOpen ? COMMUNITY_VAULT_WIDTH : COMMUNITY_MIX_WIDTH }
        : MuWindows.isOpen('character_info') ? { other: 'character-info', side: 'right' } : undefined}
      id={WINDOW_ID}
      height={community ? 429 : undefined}
      label={t(TITLE)}
      headerAction={Capacity.extensions > 0 && extensionMinimized ? <>
        <ExpansionShortcut onRestore={() => setExtensionMinimized(false)} />
        <button type="button" data-no-drag aria-label={t('common.close')} onClick={closeInventory}>×</button>
      </> : Capacity.extensions === 0 && canExpand ? <>
        <ExpansionBuy onClick={uiClick(buyExtension)} />
        <button type="button" data-no-drag aria-label={t('common.close')} onClick={closeInventory}>×</button>
      </> : undefined}
      className={`inventory${Merchant.repairMode ? ' repair-mode' : ''}`}
      column={!community && MuWindows.isOpen('character_info') ? 1 : 0}
      onClose={closeInventory}
    >
      {!community && <>
        <div className="window-title" style={{ top: TITLE_Y }}>
          {t(TITLE)}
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
          onClick={() => (MuWindows.setOpen('inventory', false))}
        />
      </>}

      {EQUIPMENT_SLOTS.map(info => (
        <EquipmentSlot
          key={info.slot}
          {...info}
          item={playerData.items[info.slot] ?? null}
          spin={!picked && hover?.slot === info.slot}
          onHover={setHover}
        />
      ))}

      <MuTableFrame
        left={GRID_FRAME_X}
        top={GRID_FRAME_Y}
        width={GRID_FRAME_WIDTH}
        height={GRID_FRAME_HEIGHT}
      />

      <InventoryGrid first={FIRST_SLOT} rows={ROWS} left={GRID_X} top={GRID_Y} hover={hover} setHover={setHover} />
      {community ? <>
        {serverSetting('wcoinOnlyShop') ? <div className="player-wallet wallet-pair">
          <span>{t('common.zen')}<b>{playerData.money.toLocaleString(i18n.language)}</b></span>
          <span>WCoin<b>{playerData.wcoin?.toLocaleString(i18n.language) ?? '…'}</b></span>
        </div> : <div className="player-wallet"><span>{t('common.zen')}</span><b>{playerData.money.toLocaleString(i18n.language)}</b></div>}
        <footer className="player-window-actions" data-no-drag>
          {actions.filter(action => action.className !== 'inventory-expand').map(action => <button type="button" key={action.file} className={action.className} title={action.tooltip} aria-label={action.tooltip}
            aria-pressed={action.checked} disabled={action.disabled} onClick={uiClick(action.onClick)}>{action.label}</button>)}
          {/* MekkaMU: Group jewels where the + was; the + went up by the X (owner, 22 December 2026). */}
          <button type="button" className="inventory-group" title={t('jewelGroup.button')} aria-label={t('jewelGroup.button')}
            onClick={uiClick(() => { void JewelMix.group('bag'); })}><i className="inventory-group-icon" aria-hidden="true" /></button>
          {/* MekkaMU: the S key's arrange as a button too (owner, 22 December 2026). */}
          <button type="button" className="inventory-sort" title={t('keys.sortInventory')} aria-label={t('keys.sortInventory')}
            onClick={uiClick(() => InventorySort.start())}>⇅</button>
          {serverSetting('vipMembership') && <button type="button" className="inventory-skin" title={t('wardrobe.title')} aria-label={t('wardrobe.title')}
            aria-pressed={wardrobeState() !== null} onClick={uiClick(() => toggleWardrobe())}>{t('wardrobe.skin')}</button>}
        </footer>
      </> : <>
        <MuSpriteFrame
          file={MONEY_SPRITE}
          width={MONEY_WIDTH}
          height={MONEY_HEIGHT}
          style={{ position: 'absolute', left: MONEY_X, top: MONEY_Y }}
        />
        <div
          className="inventory-money"
          style={{
            left: MONEY_TEXT_X,
            top: MONEY_TEXT_Y,
            color: goldColor(playerData.money),
          }}
        >
          {playerData.money.toLocaleString('en-US')}
        </div>

        <div data-no-drag="true" className="window-button" style={{ left: EXIT_BUTTON_X, top: BUTTON_Y }}>
          <MuButton
            file={EXIT_SPRITE}
            width={BUTTON_WIDTH}
            height={BUTTON_HEIGHT}
            frames={BUTTON_FRAMES}
            onClick={() => (MuWindows.setOpen('inventory', false))}
          >
            <span className="button-tooltip">{t(EXIT_TOOLTIP)}</span>
          </MuButton>
        </div>
        {actions.map(action => (
          <div key={action.file} className="window-button" data-no-drag style={{ left: action.x, top: BUTTON_Y }}>
            <MuButton file={action.file} width={BUTTON_WIDTH} height={BUTTON_HEIGHT} frames={BUTTON_FRAMES}
              disabled={action.disabled} checked={action.checked} onClick={action.onClick}>
              <span className="button-tooltip">{action.tooltip}</span>
            </MuButton>
          </div>
        ))}
      </>}
    </PlayerWindow>
    {community && Capacity.extensions > 0 && !extensionMinimized && <ExpansionWindow count={Capacity.extensions}
      onMinimize={() => setExtensionMinimized(true)} onClose={closeInventory}
      onBuy={canExpand ? uiClick(buyExtension) : undefined}>
      {Array.from({ length: Capacity.extensions }, (_, page) => <InventoryGrid key={page}
        first={FIRST_SLOT + SQUARES + page * InventoryConstants.RowsOfOneExtension * COLUMNS}
        rows={InventoryConstants.RowsOfOneExtension} left={GRID_X} top={36 + page * EXTENSION_HEIGHT}
        hover={hover} setHover={setHover} />)}
    </ExpansionWindow>}
      {!picked && !!hover && (
        <ItemTooltip
          item={hover.item}
          x={hover.x}
          y={hover.y}
          context="inventory"
          slot={hover.slot}
        />
      )}
    </>
  );
});
