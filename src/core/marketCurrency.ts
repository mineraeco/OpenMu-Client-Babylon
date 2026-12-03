import { JEWELS } from './jewels';

/** The numeric codes are part of the signed marketplace token (v2). */
export const marketCurrencies = ['zen', 'wcoinc', 'bless', 'soul', 'chaos', 'life', 'creation'] as const;
export type MarketCurrency = typeof marketCurrencies[number];

export const marketJewels = {
  bless: [14, 13], soul: [14, 14], chaos: [12, 15], life: [14, 16], creation: [14, 22],
} as const;

export type CurrencyLot = { currency: 'zen' | 'wcoinc'; amount: number };

export function validCurrencyLot(value: unknown, priceCurrency: MarketCurrency): value is CurrencyLot {
  if (!value || typeof value !== 'object') return false;
  const lot = value as Partial<CurrencyLot>;
  return (lot.currency === 'zen' || lot.currency === 'wcoinc') && lot.currency !== priceCurrency &&
    typeof lot.amount === 'number' && Number.isSafeInteger(lot.amount) && lot.amount > 0 && lot.amount <= maximumPrice(lot.currency);
}

type JewelCurrency = keyof typeof marketJewels;

export function marketJewelUnits(currency: JewelCurrency, item: { group: number; num: number; lvl?: number }): number {
  const [group, num] = marketJewels[currency];
  const level = item.lvl ?? 0;
  if (item.group === group && item.num === num && level === 0) return 1;
  if (item.group !== 12 || level < 0 || level > 2) return 0;
  const pack = JEWELS.find(j => j.single[0] === group && j.single[1] === num);
  return item.num === pack?.packed ? (level + 1) * 10 : 0;
}

/** Wallet lots and Lahap bundles have the same denomination as their loose currency. */
export function itemIsCurrency(item: { group: number; num: number; lvl?: number }, currency: MarketCurrency): boolean {
  if (currency === 'zen' || currency === 'wcoinc') {
    return item.group === -1 && item.num === (currency === 'zen' ? 0 : 1);
  }
  return marketJewelUnits(currency, item) > 0;
}

export function isMarketCurrency(value: unknown): value is MarketCurrency {
  return marketCurrencies.some(currency => value === currency);
}

export function maximumPrice(currency: MarketCurrency): number {
  // A fully expanded Season 6 bag holds 192 Lahap bundles of 30.
  return currency in marketJewels ? 192 * 30 : 2_000_000_000;
}
