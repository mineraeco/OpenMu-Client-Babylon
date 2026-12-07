import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { BonusStats, damageTaken } from './bonusStats';

it('shows percentages and flat damage separately, including zero bonuses', () => {
  const html = renderToStaticMarkup(<BonusStats bonuses={{
    armorReduction: 0.08, reflect: 0, zenBonus: 0.6899999, criticalBonus: 12, excellentBonus: 8,
  }} />);
  expect(html).toContain('8%');
  expect(html).toContain('0%');
  expect(html).toContain('69%');
  expect(html).toContain('>12<');
  expect(html).toContain('>8<');
});

it('keeps older server replies without bonuses usable', () => {
  expect(renderToStaticMarkup(<BonusStats />)).toBe('');
});

it('keeps equipment HP percentages and fixed mana in the resource group', () => {
  const html = renderToStaticMarkup(<BonusStats bonuses={{
    armorReduction: 0, reflect: 0, zenBonus: 0, criticalBonus: 0, excellentBonus: 0,
  }} gear={{ hp: { flat: 200, rate: 0.0816 }, mp: { flat: 30, rate: 0 } }} />);
  expect(html).toContain('8.16%');
  expect(html).toContain('+200');
  expect(html).toContain('+30');
  expect(html).toContain('HP');
  expect(html).toContain('MP');
});

it('counts the active Soul Barrier in the total of the damage taken without a row of its own', () => {
  const rows = damageTaken({ armorReduction: 0.1, receiveDecrease: 0.2, soulBarrier: 0.25, reflect: 0, zenBonus: 0, criticalBonus: 0, excellentBonus: 0 });
  expect(rows.map(([key]) => key)).toEqual(['charInfo.bonus.armorReduction', 'charInfo.bonus.receiveDecrease', 'charInfo.bonus.totalReduction']);
  expect(rows[2][1]).toBeCloseTo(1 - 0.9 * 0.8 * 0.75);
});

it('shows the total for the armor and an active Soul Barrier alone', () => {
  const rows = damageTaken({ armorReduction: 0.07, soulBarrier: 0.7, reflect: 0, zenBonus: 0, criticalBonus: 0, excellentBonus: 0 });
  expect(rows.map(([key]) => key)).toEqual(['charInfo.bonus.armorReduction', 'charInfo.bonus.totalReduction']);
  expect(rows[1][1]).toBeCloseTo(1 - 0.93 * 0.3);
});

it('shows no Soul Barrier and no total while only the armor reduces', () => {
  const rows = damageTaken({ armorReduction: 0.1, soulBarrier: 0, reflect: 0, zenBonus: 0, criticalBonus: 0, excellentBonus: 0 });
  expect(rows.map(([key]) => key)).toEqual(['charInfo.bonus.armorReduction']);
});
