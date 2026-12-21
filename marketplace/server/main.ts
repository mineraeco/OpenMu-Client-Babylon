import { serverPlayerCount } from './playerCount';
import { vipService } from './vip';
import { shopCatalog } from './shopCatalog';
import { createApp } from './app';
import { postgresBoxes } from './boxes';

/**
 * The marketplace service: the catalogue, the tickets, and the escrow tokens
 * the game server's plugin acts on. The routes are in app.ts; this boots
 * them.
 *
 * It refuses to start without the escrow secret. A token signed with
 * anything else is `badToken` to the plugin, so the service would run and
 * every listing would fail at the game server, which is worse than not
 * running at all.
 */

const PORT = Number(process.env.MARKETPLACE_API_PORT ?? 3300);
const HOSTNAME = process.env.MARKETPLACE_API_HOST ?? '127.0.0.1';
const SWEEP_MS = 30_000;

const secret = process.env.MARKETPLACE_ESCROW_SECRET;
if (!secret) {
  console.error(
    'marketplace: MARKETPLACE_ESCROW_SECRET is not set. It must be the same secret the game ' +
      "server's escrow plugin holds; without it no token this service mints can be acted on."
  );
  process.exit(1);
}

const boxes = postgresBoxes();
const vip = vipService(boxes.sql);

const app = createApp({
  boxes,
  vip,
  multipleCurrencies: process.env.MARKETPLACE_MULTI_CURRENCY === 'true',
  automaticPayout: process.env.MARKETPLACE_AUTO_PAYOUT === 'true',
  playersOnline: serverPlayerCount(process.env.OPENMU_STATUS_URL ?? 'http://127.0.0.1:8080/api/status'),
  shopCatalog: version => shopCatalog(boxes.sql, version),
  secret: new TextEncoder().encode(secret),
  listingFee: Number(process.env.MARKETPLACE_LISTING_FEE ?? 0),
  commissionPercent: Number(process.env.MARKETPLACE_COMMISSION_PERCENT ?? 0),
});

Bun.serve({
  maxRequestBodySize: 1024 * 1024,
  port: PORT,
  hostname: HOSTNAME,
  fetch: (req, server) => app.fetch(req, server),
});

/** What the sweep timer runs; exported so it can be called on demand. */
export const sweep = app.sweep;

setInterval(() => {
  void sweep();
}, SWEEP_MS);

/** Repaid WCoin loans get their payment back (loan.ts); a minute is quick enough for a refund. */
setInterval(() => {
  void vip.loans.refund().catch(error => console.error('marketplace: the loan refunds failed:', error));
}, 60_000);

console.info(`marketplace: serving on http://${HOSTNAME}:${PORT}`);
