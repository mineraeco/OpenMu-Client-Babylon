import { describe, expect, it, vi } from 'vitest';
import type { Item } from '../../ecs/world';
import { t } from '../../i18n';
import { displayName, itemName } from './categories';

const setOf = vi.hoisted(() => vi.fn());
vi.mock('../../controllers/item_rules/ancientSets', () => ({ ancientSetOf: setOf }));

// Adamantine Boots, the piece of the Broy set the market listed as "Ancient …".
const boots: Item = { group: 11, num: 24, lvl: 0, isAncient: true, ancientDiscriminator: 1 };

describe('market display name', () => {
  it('puts the ancient set name in front, as the tooltip does', () => {
    setOf.mockReturnValue({ name: 'Broy' });
    expect(displayName(boots)).toBe(`Broy ${itemName(boots)}`);
    expect(displayName({ ...boots, lvl: 9 })).toBe(`Broy ${itemName(boots)} +9`);
  });

  it('keeps the generic prefix while the set tables are missing', () => {
    setOf.mockReturnValue(null);
    expect(displayName(boots)).toBe(t('item.ancientPrefix', { name: itemName(boots) }));
  });
});

it('names a Seed Sphere and an Orb of Summoning as the tooltip does, without "+N"', () => {
  expect(displayName({ group: 12, num: 103, lvl: 5, durability: 0 } as Item)).toBe(itemName({ group: 12, num: 103 } as Item));
  expect(displayName({ group: 12, num: 11, lvl: 5, durability: 0 } as Item)).toBe('Orb of Bali');
});
