# marketplace

The player marketplace window's state and its link to the marketplace service and the game
server. The service lives in the repo's `marketplace/` folder; the game server half is an OpenMU
plugin ([../../../openmu/readme.md](../../../openmu/readme.md)).

## Public API
- `Marketplace` (`state.ts`): the window store (tabs, filters, paging, sell form, `confirmBuy()`,
  `cancelListing(id)`, `listForSale()`, `collectPayout()`, `refresh()`; adverts to negotiate:
  `setSellNegotiate`, `setSellNote`, `postForNegotiation()`, `negotiate(listing)`). Plus `SORTS`,
  `NOTE_MAX`, `formatZen`, `sinceLabel`, `Tab`.
- `toggleMarketplace()` (`gameBridge.ts`): syncs Zen and bag from the game, then opens or closes.
- `CATEGORIES`, `displayName(item)` (`categories.ts`); `cancellable`, `stateLabelKey`,
  `statePillKey` (`catalogue.ts`); `lookClasses(item)` (`tiers.ts`): what the window draws.
- `Listing` (`mockListings.ts`), `HistoryEntry` (`api.ts`): row types.

## How it works
- `state.ts` imports no other module's state, so the window can run alone. `gameBridge.ts` is the only adapter:
  it pushes `Hero` money, bag (slots after the equipment) and name into
  `Marketplace.syncFromGame` (an `autorun` while open) and installs `sendEscrow` as the bridge.
- Every commit (list, buy, cancel, collect) is three steps: `api.ts` asks the service for a signed
  token, `sendEscrow` sends it to the game server (`C1 E7 01`, `escrowWire.ts`) and waits up to
  15 s for the result, then the store calls `settle` so the service reads the game database. The
  item and the Zen move through the normal inventory packets. A refused buy calls `release`.
- `api.ts` sends no account name. It trades the socket's session nonce for a ticket (`/session`,
  kept 9 minutes, renewed once on a 401) and puts the nonce on every commit body.
- The catalogue shows only rows the service calls `active` (`catalogue.ts`); the player's own rows
  in every state are on the My Listings tab.
- Browse and My Listings share a feed ordered across listings and adverts. Scrolling to the end or pressing Load more reveals the next 30 results. Localized filters scan successive batches until enough matches are available. A trailing + marks a partial count. Class filters keep general goods visible and use the Season 6 class requirements for equipment and skill scrolls.
  Upgrade level is exact, price bounds are inclusive, and all selected Excellent effects must
  match. Wings, armour and weapons use the same option names and rules as the tooltip.
- Server-enabled prices can also use WCoin C or Bless, Soul, Chaos, Life and Creation jewels. The selected currency travels in the signed purchase and payout. Loose jewels and Lahap bundles count toward the same balance. A split bundle gives the buyer loose change, and the purchase requires room for the change and the purchased item. The payment is transferred through escrow, then delivered to the listing character by OpenMU's waiting-item delivery. WCoin C uses the account's cash shop balance.
- Published listings are announced in server chat. The catalogue and history identify players by character name. Market announcements appear in All and Chat even when the player hides system messages. The class shortcuts match any selected family, including its promoted classes. The exact class selector in Filters can narrow the catalogue to gear usable at a particular stage. Pending proceeds are shown in My Listings, and the market icon indicates uncollected sales. The header shows real character or account balances alongside the same currency icons used in listing prices. Fixed-price listings enter the announcement queue when the game database confirms the listed item.
- Manual collection is the default. Login notices and the market badge count unclaimed sales for the authenticated account. Collect redeems outstanding payments, even on configurations with automatic payouts enabled. Both paths lock the same escrow box and credit the same original recipient.
- With automatic payouts enabled, a sold row waits only until the game credits the seller's
  inventory. This also works when the seller's browser is closed. Wallets at the Zen cap
  keep their escrow until the entire payout fits.
- The Sell tab appends 30 bag items at a time as the grid scrolls. Hovering over a bag item or a comparable listing shows its item tooltip. Selecting a bag item opens the pricing controls. Cancel, closing the window, or leaving Sell discards the draft.
- New sales always specify a payment currency and price. A jewel or Lahap bundle requires a different currency, as do wallet lots of Zen and WCoin. The game checks the actual bag item before escrow. Wallet comparisons list the same offered currency and compare unit prices within each payment currency. The suggested price uses lots of the same quantity and payment currency.
- Legacy negotiation adverts remain visible and the seller can take them down until expiry.
- In a dev build (`APP_STAGE === 'dev'`) the store seeds fixtures (`mockListings.ts`); if the
  service is not reachable it switches to `offline` mode and edits the fixtures locally.

## Packets
- `MarketplaceEscrowResult` (`C1 E7 02`): resolves the waiting `sendEscrow` call for that listing.
- outgoing: the escrow request (`C1 E7 01 <token>`), built by `buildEscrowRequest`.

## Depends on / used by
- uses: `hero`, `session` (`gsSocket`, `sendToGS`, `isOffline`; in `gameBridge.ts` only), `social`
  and `chat/chatItemLinks.ts` (the whisper about an advert, `gameBridge.ts` only), `controllers/net/protocols/escrowWire.ts`, `controllers/net/sessionNonce.ts`,
  `servers/serverServices.ts` (`marketApiUrl`), `core/inventoryConstants.ts`, `src/i18n`.
- used by: `src/app/logic.ts` (`net.ts`), `versions/shared/ui/windows/marketplace/` (the window),
  `versions/shared/ui/hud/bottom_bar/mainFrameButtons.ts` (`toggleMarketplace`),
  `versions/shared/ui/windows/marketplace/dev.tsx` (the harness behind `marketplace.html`).

## Change it
- a new service call: add it to `api.ts`, add it to `MarketApi` in `state.ts` and to
  `mockService.ts`.
- a category rule: `categoryOf` in `categories.ts`.
- card glow tiers: `tierOf` in `tiers.ts`.
- look at the window without a game: `bun run dev`, open `/marketplace.html`.

## Tests
- `api.test.ts`: every commit body carries the session nonce and the ticket.
- `catalogue.test.ts`: `mergeCatalogue`, `isOnSale`, `cancellable`, state labels and pills.
- `state.test.ts`: list, buy, cancel and collect flows against a fake api and bridge; adverts load,
  sort last, open a whisper instead of a buy, and come down through the service.
- The service's own (`bun run test:server`): `marketplace/server/app.test.ts` "fixed-price sales".
- `tiers.test.ts`: `tierOf` steps and `lookClasses`.

## Notes
### dev.tsx (`versions/shared/ui/windows/marketplace/dev.tsx`)
- The harness behind `marketplace.html`; it draws, so it lives with the window, not here. It mounts the window alone against fixtures, with
  `mockService.ts` playing both the service and the game server, so list, buy, cancel and collect
  can be walked through with fake tokens.
- It loads the game version first (same as `src/app/main.tsx`), because the item tooltips read the packet
  layer; everything after that is a dynamic import. Dev only, not in the production build.
