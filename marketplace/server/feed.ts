import { MARKET_BATCH_SIZE, type MarketFeedEntry } from '../../src/core/marketFeed';
import { db } from './db';

type Row = Omit<MarketFeedEntry, 'item' | 'mine'> & { item: string; mine: number };

/** The same keys order the first page and locate the next one, even if another listing disappears. */
function feedOrder(sort: string | null) {
  const keys = [];
  if (sort === 'price-asc' || sort === 'price-desc') {
    keys.push('offerId IS NOT NULL', "coalesce(currency, '')", sort === 'price-desc' ? '-price' : 'price');
  } else if (sort === 'deal') {
    keys.push('offerId IS NOT NULL');
  }
  keys.push('-listedAt', 'id');
  return keys;
}

/** One stable order across escrow listings and unexpired adverts. Private rows belong to the ticket holder. */
export function marketFeed(account: string, now: number, query: URLSearchParams) {
  const mine = query.get('tab') === 'mine';
  const category = mine ? 'all' : query.get('category') || 'all';
  const own = mine ? 'seller = $account AND' : '';
  const pool = `SELECT id, seller_char AS seller, category, item_json AS item, created_at AS listedAt,
      price, currency, state, proceeds, NULL AS note, NULL AS offerId, seller = $account AS mine
      FROM listings WHERE ${own} ${mine ? "state NOT IN ('cancelled','paid')" : "state = 'active'"}
    UNION ALL SELECT 'offer-' || id, seller_char, category, item_json, created_at,
      0, NULL, NULL, NULL, note, id, seller = $account FROM offers WHERE ${own} expires_at > $now`;
  const params = { $account: account, $now: now };
  const groups = db.query<{ category: string; count: number }, typeof params>(
    `SELECT category, count(*) AS count FROM (${pool}) GROUP BY category`
  ).all(params);
  const counts: Record<string, number> = Object.fromEntries(groups.map(group => [group.category, group.count]));
  counts.all = groups.reduce((sum, group) => sum + group.count, 0);

  const keys = feedOrder(query.get('sort'));
  const order = keys.join(', ');
  const after = query.get('after');
  // Cursors are JSON arrays produced by SQLite. Reject malformed input without passing it to json_extract.
  let cursor: unknown;
  if (after && after.length <= 512) {
    try { cursor = JSON.parse(after); } catch { /* An invalid cursor starts at the beginning. */ }
  }
  const valid = Array.isArray(cursor) && cursor.length === keys.length
    && cursor.every(key => typeof key === 'number' || typeof key === 'string');
  const offset = Number(query.get('offset') || 0);
  const args = { ...params, $category: category, $after: valid ? after : null,
    $offset: !valid && Number.isSafeInteger(offset) && offset >= 0 ? offset : 0 };
  const boundary = keys.map((_, index) => `json_extract($after, '$[${index}]')`).join(', ');
  const rows = db.query<Row & { cursor: string }, typeof args>(`
    SELECT *, json_array(${order}) AS cursor FROM (${pool})
    WHERE ($category = 'all' OR category = $category)
      AND ($after IS NULL OR (${order}) > (${boundary}))
    ORDER BY ${order} LIMIT ${MARKET_BATCH_SIZE + 1} OFFSET $offset`
  ).all(args);
  const page = rows.slice(0, MARKET_BATCH_SIZE);
  return {
    counts,
    rows: page.map(({ cursor: _, ...row }) => ({ ...row, item: JSON.parse(row.item), mine: Boolean(row.mine) })),
    nextCursor: rows.length > page.length ? page[page.length - 1].cursor : null,
  };
}
