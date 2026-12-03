import './style.less';
import { useEffect, useRef, useState } from 'react';
import { observer } from 'mobx-react-lite';
import type { Item } from '@/ecs/world';
import { Bag } from '@/modules/inventory';
import { itemNameColor } from '@/controllers/interface';
import { ItemTooltip } from '../item_tooltip';

/**
 * An item linked into chat: its name in the tooltip's name colour, and the
 * tooltip itself, picture first, while the pointer is on it. The tooltip
 * sits on `document.body`, so the chat window's scale does not reach it.
 * `label` is the chat module's `itemLinkLabel(item)`, handed in by the caller.
 */
export const ChatItemLink = observer(({ item, label }: { item: Item; label: string }) => {
  const [at, setAt] = useState<{ x: number; y: number } | null>(null);
  const [pinned, setPinned] = useState(false);
  const link = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!pinned) return;
    const dismiss = () => { setPinned(false); setAt(null); };
    const outside = (event: PointerEvent) => { if (!link.current?.contains(event.target as Node)) dismiss(); };
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopImmediatePropagation();
      dismiss();
    };
    document.addEventListener('pointerdown', outside);
    window.addEventListener('keydown', escape, true);
    return () => {
      document.removeEventListener('pointerdown', outside);
      window.removeEventListener('keydown', escape, true);
    };
  }, [pinned]);
  return (
    <button type="button" ref={link} aria-expanded={Boolean(at)}
      className={`chat-item-link color-${itemNameColor(item)}`}
      onMouseEnter={e => setAt({ x: e.clientX, y: e.clientY })}
      onMouseLeave={() => { if (!pinned) setAt(null); }}
      onClick={e => {
        const box = e.currentTarget.getBoundingClientRect();
        setAt(pinned ? null : { x: box.left, y: box.bottom });
        setPinned(!pinned);
      }}
    >
      {label}
      {at && !Bag.pickedItem && (
        <ItemTooltip item={item} x={at.x} y={at.y} context="plain" picture />
      )}
    </button>
  );
});
