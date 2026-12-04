import { observer } from 'mobx-react-lite';
import type { Item } from '@/ecs/world';
import { t } from '@/i18n';
import { itemStats } from '@/controllers/item_rules/itemStats';
import { isAmmo } from '@/controllers/item_rules/itemSpecials';

export const DurabilityBar = observer(function DurabilityBar({ item }: { item: Item }) {
  if (item.durability == null || item.expiresAt) return null;
  const stats = itemStats(item);
  if (!stats || stats.def.slot < 0 || isAmmo(stats.def) || !(stats.def.durability || stats.def.magicDur) || stats.maxDurability <= 0) return null;

  const max = stats.maxDurability;
  const current = Math.max(0, Math.min(item.durability, max));
  const percent = 100 * current / max;
  return <span className="inventory-durability" role="meter" aria-label={t('item.durability', { current, max })}
    aria-valuemin={0} aria-valuemax={max} aria-valuenow={current}>
    <span data-wear={percent <= 10 ? 'critical' : percent <= 30 ? 'low' : 'normal'} style={{ width: percent + '%' }} />
  </span>;
});
