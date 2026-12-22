import { useLayoutEffect, useState, type ReactNode } from 'react';
import { observer } from 'mobx-react-lite';
import { WINDOW_WIDTH } from '@/controllers/interface/components/mu_window';
import { useUiViewport } from '@/controllers/interface/components/ui_stage';
import { MuWindows } from '@/controllers/interface/windowManager';
import { InventoryConstants } from '@/core/inventoryConstants';
import { t } from '@/i18n';
import { Economy } from '@/modules/economy/economy';
import { PlayerWindow } from '../_shared/playerWindow';
import { expansionPlacement } from './expansionPlacement';
import { SQUARE } from './layout';

const id = 'inventory-extension';
export const EXTENSION_HEIGHT = InventoryConstants.RowsOfOneExtension * SQUARE + 4;

export const ExpansionShortcut = observer(function ExpansionShortcut({ onRestore }: { onRestore: () => void }) {
  return <button type="button" className="expansion-shortcut" data-no-drag
    aria-label={t('inventory.extension')} title={t('inventory.extension')} aria-expanded={false} onClick={onRestore}>
    <span className="expansion-bag-icon" aria-hidden="true" />
  </button>;
});

/** The + that buys one more row of the bag (MekkaMU, owner 22 December 2026). */
export function ExpansionBuy({ onClick, below = false }: { onClick: () => void; below?: boolean }) {
  return <button type="button" className={below ? 'expansion-buy below' : 'expansion-buy'} data-no-drag
    aria-label={t('inventory.expand')} title={t('inventory.expand')} onClick={onClick}>+</button>;
}

/** Room under the last unlocked row for the + of the next one. */
const BUY_ROW_HEIGHT = 30;

export const ExpansionWindow = observer(function ExpansionWindow({ count, onMinimize, onClose, onBuy, children }: {
  count: number; onMinimize: () => void; onClose: () => void; onBuy?: () => void; children: ReactNode;
}) {
  const viewport = useUiViewport();
  const width = WINDOW_WIDTH;
  const height = 40 + count * EXTENSION_HEIGHT + (onBuy ? BUY_ROW_HEIGHT : 0);
  const scale = MuWindows.scaleOf(id);
  const anchored = MuWindows.placement(id).x === null;
  const vaultOpen = Economy.vaultOpen;
  const characterOpen = MuWindows.isOpen('character_info');
  const [position, setPosition] = useState<{ left: number; top: number }>();
  // MekkaMU: until the player drags them somewhere else, the unlocked rows stand beside the bag and follow it.
  useLayoutEffect(() => {
    const bag = document.querySelector('.player-window.inventory');
    if (!bag || !anchored) return;
    const place = () => {
      const others = Array.from(document.querySelectorAll('.player-window.vault, .player-window.character-info, .player-window.personal-shop'))
        .map(el => el.getBoundingClientRect());
      const next = expansionPlacement(bag.getBoundingClientRect(), others, { width: width * scale, height: height * scale }, viewport);
      setPosition(old => old && old.left === next.left && old.top === next.top ? old : next);
    };
    place();
    const moved = new MutationObserver(place);
    moved.observe(bag, { attributes: true, attributeFilter: ['style', 'class'] });
    return () => moved.disconnect();
  }, [anchored, viewport, scale, width, height, vaultOpen, characterOpen]);
  return <PlayerWindow id={id} community className="inventory-extension" width={width} height={height} column={1}
    label={t('inventory.extension')} onClose={onClose}
    headerAction={<button type="button" data-no-drag aria-label={t('inventory.extension')}
      title={t('inventory.extension')} aria-expanded={true} onClick={onMinimize}>−
    </button>}
    anchoredStyle={position && { ...position, right: 'auto', bottom: 'auto', transformOrigin: '0 0' }}>
    {children}
    {onBuy && <div className="expansion-buy-row" style={{ top: 36 + count * EXTENSION_HEIGHT }}><ExpansionBuy below onClick={onBuy} /></div>}
  </PlayerWindow>;
});
