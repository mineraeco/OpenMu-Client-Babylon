# Season 6 item shop

The game server announces its shop script on login. The HUD reads the matching packages and prices from the world's catalogue service. Opening the shop, reading balances, buying and collecting use OpenMU's D2 game packets. OpenMU accepts purchases on every map and checks the player state, balance and delivery.

Worlds with the community HUD can set `wcoinOnlyShop` in the server manifest (`MU_WCOIN_ONLY_SHOP` in the installer). The shop displays WCoin C as WCoin and offers only packages priced in that currency. Previously purchased products remain available in storage. The inventory shows the same account balance next to Zen, including outside safe zones.

On worlds advertising immediate expansions, the server sends the `item_shop` module four bytes on open and after an expansion purchase or claim: used backpacks, maximum backpacks, vault extended, and vault certificate in storage. The shop and inventory use those absolute counts. Other worlds keep the original storage flow.
