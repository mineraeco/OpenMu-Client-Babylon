import type postgres from 'postgres';

/** Prices come from the same configuration that the game server uses to settle a purchase. */
export function shopCatalog(sql: ReturnType<typeof postgres>, version: readonly number[]) {
  const [zone, year, revision] = version;
  return sql`
    SELECT p."PackageSequence" AS id, split_part(p."Name", '||', 1) AS name,
           p."CoinType" AS currency, p."Price" AS price, p."IsBundle" AS bundle,
           json_agg(json_build_object(
             'id', v."PriceSequence", 'product', v."ProductSequence",
             'name', split_part(i."Name", '||', 1), 'price', v."Price",
             'quantity', v."Quantity", 'minutes', extract(epoch FROM v."Duration") / 60,
             'group', i."Group", 'number', i."Number", 'level', v."ItemLevel"
           ) ORDER BY v."PriceSequence") AS products
    FROM config."CashShopConfiguration" c
    JOIN config."CashShopPackage" p ON p."CashShopConfigurationId" = c."Id"
    JOIN config."CashShopProduct" v ON v."CashShopPackageId" = p."Id"
    LEFT JOIN config."ItemDefinition" i ON i."Id" = v."ItemDefinitionId"
    WHERE p."IsForSale" AND c."ScriptSaleZone" = ${zone} AND c."ScriptYear" = ${year}
      AND c."ScriptYearId" = ${revision}
    GROUP BY p."Id" ORDER BY name, id`;
}
