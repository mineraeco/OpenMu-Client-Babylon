import postgres from 'postgres';

/**
 * The escrow boxes, read from OpenMU's own database.
 *
 * A box is an `ItemStorage` row nobody owns: not an account's vault, not a
 * character's inventory, not a merchant's stock. The game server's plugin
 * moves a listed item into it, a buyer's purchase out of it (leaving the
 * price as the box's `Money`), and deletes it when the seller collects. The
 * plugin never tells the service what it did; the service looks.
 *
 * The box id is minted here before anything moves and stored on the listing,
 * so no box can exist that a listing does not name.
 */

export const DATABASE_URL =
  process.env.DATABASE_URL || 'postgres://postgres:admin@127.0.0.1:5432/openmu';

type BoxItem = {
  id: string;
  group: number;
  number: number;
  level: number;
  durability: number;
  excellentFlags?: number;
  wingOptions?: number;
};

export type BoxState = {
  exists: boolean;
  money: number;
  /** The one item a box holds, or null when it holds none (or does not exist). */
  item: BoxItem | null;
};

export const NO_BOX: BoxState = { exists: false, money: 0, item: null };

/** What the service needs from Postgres; tests hand in a map instead. */
export interface Boxes {
  wcoinBalance?(account: string): Promise<number | null>;
  inventoryId?(account: string, character: string): Promise<string | null>;
  withLock?<T>(boxId: string, work: () => Promise<T>): Promise<T>;
  state(boxId: string): Promise<BoxState>;
  /** Whether the character named is on the account, both spelt as OpenMU stores them. */
  ownsCharacter(account: string, character: string): Promise<boolean>;
}

type BoxRow = {
  money: number;
  item_id: string | null;
  group: number | null;
  number: number | null;
  level: number | null;
  durability: number | null;
  excellent_flags: number;
  wing_options: number;
};

type PostgresBoxes = Boxes & {
  sql: ReturnType<typeof postgres>;
  /** Boxes in Postgres that nothing owns, for the audit. */
  unowned(): Promise<{ id: string; money: number; items: number }[]>;
  end(): Promise<void>;
};

export function postgresBoxes(url = DATABASE_URL): PostgresBoxes {
  const sql = postgres(url);
  const locks = postgres(url, { max: 4 });

  return {
    sql,

    async withLock<T>(boxId: string, work: () => Promise<T>): Promise<T> {
      return locks.begin(async tx => {
        await tx`SELECT pg_advisory_xact_lock(hashtextextended(${boxId}::text, 0))`;
        return await work();
      }) as Promise<T>;
    },

    async state(boxId: string): Promise<BoxState> {
      const rows = await sql<BoxRow[]>`
        SELECT s."Money" AS money, i."Id" AS item_id, d."Group" AS "group",
               d."Number" AS "number", i."Level" AS level, i."Durability" AS durability,
               COALESCE(options.excellent_flags, 0) AS excellent_flags,
               COALESCE(options.wing_options, 0) AS wing_options
        FROM data."ItemStorage" s
        LEFT JOIN data."Item" i ON i."ItemStorageId" = s."Id" AND i."ItemSlot" = 0
        LEFT JOIN LATERAL (
          SELECT bit_or(1 << (opt."Number" - 1)) FILTER (WHERE opt."OptionTypeId" = '6487c498-58e0-48e5-b409-35d7598313fc') AS excellent_flags,
                 bit_or(1 << (opt."Number" - 1)) FILTER (WHERE opt."OptionTypeId" = '55cb57a7-4fc6-47bb-9fee-84e6c4ebce95') AS wing_options
          FROM data."ItemOptionLink" link
          JOIN (SELECT "Id", "OptionTypeId", "Number" FROM config."IncreasableItemOption"
                UNION ALL SELECT "Id", "OptionTypeId", "Number" FROM config."ItemOption") opt ON opt."Id" = link."ItemOptionId"
          WHERE link."ItemId" = i."Id" AND opt."Number" BETWEEN 1 AND 6
        ) options ON true
        LEFT JOIN config."ItemDefinition" d ON d."Id" = i."DefinitionId"
        WHERE s."Id" = ${boxId}
        ORDER BY i."ItemSlot"`;
      if (rows.length === 0) return NO_BOX;

      const items = rows.filter(r => r.item_id !== null);
      if (items.length > 1) {
        console.error(`marketplace: box ${boxId} holds ${items.length} items; using the first`);
      }
      const first = items[0];
      return {
        exists: true,
        money: Number(rows[0].money ?? 0),
        item: first
          ? {
              id: first.item_id as string,
              group: Number(first.group ?? -1),
              number: Number(first.number ?? -1),
              level: Number(first.level ?? 0),
              durability: Number(first.durability ?? 0),
              excellentFlags: Number(first.excellent_flags),
              wingOptions: Number(first.wing_options),
            }
          : null,
      };
    },

    async wcoinBalance(account: string) {
      const [row] = await sql<{ balance: number }[]>`
        SELECT "WCoinC" AS balance FROM data."Account" WHERE "LoginName" = ${account}`;
      return row?.balance ?? null;
    },

    async inventoryId(account: string, character: string) {
      const [row] = await sql<{ id: string }[]>`
        SELECT c."InventoryId" AS id FROM data."Character" c JOIN data."Account" a ON a."Id" = c."AccountId"
        WHERE c."Name" = ${character} AND a."LoginName" = ${account}`;
      return row?.id ?? null;
    },

    async ownsCharacter(account: string, character: string): Promise<boolean> {
      const rows = await sql`
        SELECT 1 FROM data."Character" c
        JOIN data."Account" a ON a."Id" = c."AccountId"
        WHERE a."LoginName" = ${account} AND c."Name" = ${character}
        LIMIT 1`;
      return rows.length > 0;
    },

    async unowned() {
      const rows = await sql<{ id: string; money: number; items: number }[]>`
        SELECT s."Id" AS id, s."Money" AS money,
               (SELECT count(*) FROM data."Item" i WHERE i."ItemStorageId" = s."Id") AS items
        FROM data."ItemStorage" s
        WHERE NOT EXISTS (SELECT 1 FROM data."Account" a WHERE a."VaultId" = s."Id")
          AND NOT EXISTS (SELECT 1 FROM data."Character" c WHERE c."InventoryId" = s."Id")
          AND NOT EXISTS (SELECT 1 FROM config."MonsterDefinition" m WHERE m."MerchantStoreId" = s."Id")`;
      return rows.map(r => ({ id: r.id, money: Number(r.money), items: Number(r.items) }));
    },

    end: async () => { await Promise.all([sql.end({ timeout: 5 }), locks.end({ timeout: 5 })]); },
  };
}
