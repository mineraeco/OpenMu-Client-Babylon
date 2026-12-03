import type { MarketCurrency } from './marketCurrency';

export const MARKET_BATCH_SIZE = 30;

export type MarketFeedEntry = {
  id: string; seller: string; category: string; listedAt: number; price: number; mine: boolean;
  currency: MarketCurrency | null; proceeds: number | null; note: string | null; offerId: string | null;
  state: 'pending' | 'active' | 'claimed' | 'sold' | 'paid' | 'returning' | 'cancelled' | null;
  item: { group: number; num: number };
};

export type MarketFeedPage = { rows: MarketFeedEntry[]; counts: Record<string, number>; nextCursor?: string | null };
