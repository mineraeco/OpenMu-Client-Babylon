import { observer } from 'mobx-react-lite';
import type { Item } from '@/ecs/world';
import { isFiveCountPiece, isPackedJewel, stackCount } from '@/controllers/item_rules';
import { MuNumber } from '@/controllers/interface/components/mu_number';

type Stackable = Pick<Item, 'group' | 'num' | 'lvl' | 'durability'>;

/** `RenderNumberOfItem`: the count at x + width - 6, y + 1 of the item (NewUIInventoryCtrl.cpp:1531-1583), or null. */
export function stackNumberAt(item: Stackable, width: number): { value: number; x: number; y: number } | null {
  if (isPackedJewel(item.group, item.num)) return null;
  const value = stackCount(item);
  return value > 1 ? { value, x: width - (value >= 100 ? 10 : 6), y: 1 } : null;
}

/** The count in the original's bitmap digits (`RenderNumber`, newui_number1), over an item `width` px wide. */
export const StackNumber = observer(function StackNumber({ item, width }: { item: Stackable; width: number }) {
  if (isFiveCountPiece(item.group, item.num)) {
    return <span style={{ position: 'absolute', right: 0, top: 0, color: 'white', font: 'bold 10px/1 sans-serif', textShadow: '0 1px 2px black', pointerEvents: 'none' }}>{stackCount(item)}/5</span>;
  }
  const at = stackNumberAt(item, width);
  return at && <MuNumber value={at.value} scale={at.value >= 100 ? 0.82 : 1} x={at.x} y={at.y} style={{ pointerEvents: 'none' }} />;
});
