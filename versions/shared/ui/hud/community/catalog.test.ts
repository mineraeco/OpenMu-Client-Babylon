import { expect, it } from 'vitest';
import { loadShopMetadata, catalogEntries, type PackageMetadata } from './catalog';
import type { ShopPackage } from '@/modules/item_shop';

const product = { id: 44, product: 8, group: 14, number: 70, name: 'Elite Healing Potion', level: 0, minutes: 0, quantity: 20, price: 20 };
const pack: ShopPackage = { id: 96, name: 'Elite Healing Potion', currency: 0, price: 99, bundle: false, products: [product] };

it('uses the advertised Season 6 script for item types across currencies', async () => {
  const sections = await loadShopMetadata('512.2012.84', 'en');
  expect([96, 97, 360, 29, 462].map(id => sections.get(id)?.section)).toEqual(['Potion', 'Potion', 'Ticket', 'Pet', 'Box']);
});

it('keeps the displayed variant, its picture and its purchase identifiers together', async () => {
  const [entry] = catalogEntries([pack], new Map([[96, {section: 'Potion', description: ''}]]));
  const [offer] = entry.offers;
  expect(offer).toMatchObject({ id: 44, price: 20, products: [product] });
  const [bundle] = catalogEntries([{ ...pack, bundle: true }], await loadShopMetadata('unknown', 'pt'));
  expect(bundle.offers[0]).toMatchObject({ id: 0, price: 99, products: [product] });
});

it('shows one card per package in script order and keeps the price of every duration', () => {
  const longer = { ...product, id: 49, minutes: 4320, price: 57 };
  const withVariants = { ...pack, products: [product, longer] };
  const secondCurrency = { ...pack, id: 97, currency: 1 };
  const cards = catalogEntries([withVariants, secondCurrency], new Map([[97, {section: 'Potion', description: ''}], [96, {section: 'Potion', description: ''}]]));
  expect(cards.map(c => c.pack.id)).toEqual([97, 96]);
  expect(cards[1].offers.map(o => [o.id, o.price])).toEqual([[44, 20], [49, 57]]);
});

it('shows the benefits in Portuguese for both currencies without advertising script prices', async () => {
  const metadata = await loadShopMetadata('512.2012.84', 'pt');
  const panda = metadata.get(30)?.description;
  expect(panda).toContain('50% de experiência');
  expect(panda).toContain('50 de defesa');
  expect(panda).toContain('Zen');
  expect(metadata.get(31)?.description).toBe(panda);
  expect(metadata.get(389)?.description).toContain('10 pontos percentuais');
  expect(metadata.get(96)?.description).toContain('100%');
  expect((await loadShopMetadata('512.2012.84', 'en')).get(30)?.description).toMatch(/EXP 50% increase/i);
  expect((await loadShopMetadata('512.2012.84', 'en')).get(30)?.description).not.toMatch(/W Coin|700|#/);
});

it('carries the same description from the package to every purchase option', () => {
  const [entry] = catalogEntries([pack], new Map([[pack.id, { section: 'Potion', description: 'Restores HP.' }]]));
  expect(entry.offers.map(o => o.description)).toEqual(['Restores HP.']);
});

it('keeps only WCoin C offers when the world uses WCoin alone', () => {
  const packages = [pack, { ...pack, id: 97, currency: 1 }, { ...pack, id: 98, currency: 2 }];
  expect(catalogEntries(packages, new Map(), true).map(entry => entry.pack.id)).toEqual([96]);
  expect(catalogEntries(packages, new Map()).map(entry => entry.pack.id)).toEqual([96, 97, 98]);
});

it('shows every talisman in the same section, whatever the script says', () => {
  const talisman = (id: number, group: number, number: number) =>
    ({ ...pack, id, name: `Talisman ${id}`, products: [{ ...product, group, number }] });
  const packages = [talisman(98, 14, 53), talisman(262, 14, 96), talisman(68, 13, 70), talisman(70, 13, 69)];
  const metadata = new Map<number, PackageMetadata>([[98, { section: 'Special', description: '' }],
    [68, { section: 'Accessory', description: '' }], [70, { section: 'Accessory', description: '' }]]);
  expect(new Set(catalogEntries(packages, metadata).map(entry => entry.section))).toEqual(new Set(['Special']));
});
