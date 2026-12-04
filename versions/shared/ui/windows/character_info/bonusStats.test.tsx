import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { BonusStats } from './bonusStats';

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
