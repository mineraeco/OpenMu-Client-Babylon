import type { Product, ShopPackage } from '@/modules/item_shop';
import type { TextKey } from '@/i18n';
import { portuguesePackageDescription } from './shopDescriptions.pt';
import { categoryOf } from '@/modules/marketplace/categories';

export const sectionLabels = {
  Equipment: 'shop.equipment', Accessory: 'marketplace.cat.accessories', Pet: 'marketplace.cat.pets',
  Potion: 'gm.itemGroup.potions', Ticket: 'shop.tickets', Buff: 'shop.buffs', Box: 'shop.boxes',
  Special: 'marketplace.cat.misc',
  // MekkaMU: the dyes of the wings and capes.
  Skin: 'wardrobe.shopSection',
} satisfies Record<string, TextKey>;
export type ShopSection = keyof typeof sectionLabels;
export type PackageMetadata = { section?: ShopSection; description: string };
export type Offer = { description: string; pack: ShopPackage; id: number; price: number; products: Product[] };
export type CatalogEntry = { pack: ShopPackage; section: ShopSection; offers: Offer[] };

// IBSCategory names the section; IBSPackage associates it with a package sequence.
// Only the two small script files for the active shop are loaded when the shop opens.
const files = import.meta.glob<string>('/Data/InGameShopScript/*/{IBSCategory,IBSPackage}.txt', {
  query: '?raw', import: 'default',
});

export async function loadShopMetadata(script: string, language: string): Promise<Map<number, PackageMetadata>> {
  const result = new Map<number, PackageMetadata>();
  const [zone, year, revision] = script.split('.');
  if (!revision) return result;
  const folder = `/Data/InGameShopScript/${zone}.${year}.${revision.padStart(3, '0')}`;
  const categories = files[`${folder}/IBSCategory.txt`];
  const packages = files[`${folder}/IBSPackage.txt`];
  if (!categories || !packages) return result;
  const [categoryText, packageText] = await Promise.all([categories(), packages()]);
  const sections = new Map<number, ShopSection>();
  for (const line of categoryText.trim().split(/\r?\n/)) {
    const [id, name] = line.split('@', 2);
    if (Object.hasOwn(sectionLabels, name)) sections.set(Number(id), name as ShopSection);
  }
  for (const line of packageText.trim().split(/\r?\n/)) {
    const [id, , sequence, name, , , nativeText] = line.split('@', 7);
    if (!sequence || !name) continue;
    // Variant prices and durations come from the server. The script repeats old price lists after the benefits.
    const original = (nativeText ?? '').split('#').map(part => part.trim())
      .filter(part => part && !/^\d.*W\s*Coin/i.test(part))
      .join('\n').replace(/\uFFFD+(?=[st]\b)/g, "'");
    const translated = language === 'pt' ? portuguesePackageDescription(name) : undefined;
    result.set(Number(sequence), { section: sections.get(Number(id)), description: translated ?? original });
  }
  return result;
}

/**
 * MekkaMU: every talisman goes in one section. The script files Luck under Special and Mobility and
 * Resurrection under Accessory, and Chaos Assembly, which the script lacks, fell back to another one.
 */
const TALISMANS = new Set(['14/53', '14/96', '13/69', '13/70']);
const TALISMAN_SECTION: ShopSection = 'Special';

/**
 * MekkaMU (owner, 21 December 2026): every ring goes with the accessories, and the Fenrir with the pets. The script
 * filed the Panda and Skeleton rings apart, and the rings it lacks fell back to Special.
 */
const RINGS = new Set(['13/20', '13/39', '13/40', '13/41', '13/68', '13/76', '13/107', '13/122']);

function ownSection(product?: Product): ShopSection | undefined {
  if (!product) return undefined;
  const key = `${product.group}/${product.number}`;
  if (TALISMANS.has(key)) return TALISMAN_SECTION;
  if (RINGS.has(key)) return 'Accessory';
  if (key === '13/37') return 'Pet';
  if (key === '14/250') return 'Skin';
  return undefined;
}

function fallbackSection(product?: Product): ShopSection {
  if (!product || product.group === null || product.number === null) return 'Special';
  switch (categoryOf({ group: product.group, num: product.number })) {
    case 'pets': return 'Pet';
    case 'accessories': return 'Accessory';
    case 'consumables': return 'Potion';
    case 'weapons': case 'armour': case 'shields': case 'wings': return 'Equipment';
    default: return 'Special';
  }
}

export function catalogEntries(packages: ShopPackage[], metadata: ReadonlyMap<number, PackageMetadata>, wcoinOnly = false): CatalogEntry[] {
  const byId = new Map(packages.map(pack => [pack.id, pack]));
  const ordered = new Set([...metadata.keys(), ...byId.keys()]);
  const entries: CatalogEntry[] = [];
  for (const id of ordered) {
    const pack = byId.get(id);
    if (!pack?.products.length || (wcoinOnly && pack.currency !== 0)) continue;
    const info = metadata.get(id);
    const description = info?.description ?? '';
    // The shortest time and the smallest quantity first: a 15-day price added later still comes before the 30 days.
    const products = [...pack.products].sort((a, b) => a.minutes - b.minutes || a.quantity - b.quantity || a.price - b.price);
    const offers = pack.bundle
      ? [{ description, pack, id: 0, price: pack.price, products: pack.products }]
      : products.map(product => ({ description, pack, id: product.id, price: product.price, products: [product] }));
    const section = ownSection(pack.products[0]) ?? info?.section ?? fallbackSection(pack.products[0]);
    entries.push({ pack, section, offers });
  }
  return entries;
}
