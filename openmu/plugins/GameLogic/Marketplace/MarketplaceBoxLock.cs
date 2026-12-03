// <copyright file="MarketplaceBoxLock.cs" company="MUnique">
// Licensed under the MIT License. See LICENSE file in the project root for full license information.
// </copyright>

namespace MUnique.OpenMU.GameLogic.Marketplace;

using MUnique.OpenMU.Persistence.EntityFramework;
using Npgsql;

/// <summary>Coordinates OpenMU transfers and catalogue reconciliation across processes.</summary>
internal sealed class MarketplaceBoxLock(NpgsqlConnection connection, NpgsqlTransaction transaction) : IAsyncDisposable
{
    private static readonly Lazy<string> ConnectionString = new(() => new ConfigFileDatabaseConnectionStringProvider()
        .GetConnectionSetting(typeof(EntityDataContext)).ConnectionString!);

    // Holding an advisory lock must leave a connection available for the player's own EF transaction.
    private static readonly Lazy<string> LockConnectionString = new(() =>
        new NpgsqlConnectionStringBuilder(ConnectionString.Value) { ApplicationName = "OpenMU Marketplace Escrow" }.ConnectionString);

    public static async ValueTask<MarketplaceBoxLock> OpenAsync(Guid boxId)
    {
        var connection = new NpgsqlConnection(LockConnectionString.Value);
        try
        {
            await connection.OpenAsync().ConfigureAwait(false);
            var transaction = await connection.BeginTransactionAsync().ConfigureAwait(false);
            await using var command = new NpgsqlCommand("SELECT pg_advisory_xact_lock(hashtextextended(@box, 0))", connection, transaction);
            command.Parameters.AddWithValue("box", boxId.ToString("D"));
            await command.ExecuteNonQueryAsync().ConfigureAwait(false);
            return new MarketplaceBoxLock(connection, transaction);
        }
        catch
        {
            await connection.DisposeAsync().ConfigureAwait(false);
            throw;
        }
    }

    /// <summary>Checks the durable outcome if the connection carrying an EF commit lost its reply.</summary>
    public static async ValueTask<bool> WasSavedAsync(EscrowToken token, Guid itemId, Guid destination)
    {
        await using var probe = new NpgsqlConnection(ConnectionString.Value);
        await probe.OpenAsync().ConfigureAwait(false);
        if (token.LotCurrency is not null)
        {
            await using var check = new NpgsqlCommand("""SELECT "Money" FROM data."ItemStorage" WHERE "Id" = @id FOR UPDATE""", probe);
            check.Parameters.AddWithValue("id", token.BoxId);
            var money = await check.ExecuteScalarAsync().ConfigureAwait(false);
            return token.Operation switch
            {
                EscrowOperation.List => money is int held && held == -token.LotAmount,
                EscrowOperation.Buy => money is int proceeds && proceeds == token.Amount - token.Fee,
                EscrowOperation.Cancel => money is null,
                _ => false,
            };
        }

        var collecting = token.Operation == EscrowOperation.Collect;
        var query = collecting
            ? """SELECT "Id" FROM data."ItemStorage" WHERE "Id" = @id FOR UPDATE"""
            : """SELECT "ItemStorageId" FROM data."Item" WHERE "Id" = @id FOR UPDATE""";
        await using var command = new NpgsqlCommand(query, probe);
        command.Parameters.AddWithValue("id", collecting ? token.BoxId : itemId);
        var stored = await command.ExecuteScalarAsync().ConfigureAwait(false);
        return collecting ? stored is null : stored is Guid owner && owner == destination;
    }

    public async ValueTask CreditOfflineAsync(EscrowToken token, Guid? inventoryId)
    {
        var query = token.Currency switch
        {
            MarketCurrency.WCoinC => """
                WITH credited AS (
                    UPDATE data."Account" a SET "WCoinC" = a."WCoinC" + box."Money"
                    FROM data."ItemStorage" box
                    WHERE a."LoginName" = @account AND box."Id" = @box AND box."Money" = @amount
                      AND box."Money" >= 0 AND a."WCoinC" <= 2147483647 - box."Money"
                      AND NOT EXISTS (SELECT 1 FROM data."Item" i WHERE i."ItemStorageId" = @box)
                    RETURNING box."Id")
                DELETE FROM data."ItemStorage" box USING credited WHERE box."Id" = credited."Id"
                """,
            MarketCurrency.Zen => """
            WITH credited AS (
                UPDATE data."ItemStorage" wallet SET "Money" = wallet."Money" + box."Money"
                FROM data."ItemStorage" box, data."Character" c, data."Account" a
                WHERE c."AccountId" = a."Id" AND a."LoginName" = @account
                  AND (c."InventoryId" = @inventory OR (@inventory IS NULL AND c."Name" = @character))
                  AND wallet."Id" = c."InventoryId" AND box."Id" = @box AND box."Id" <> wallet."Id"
                  AND box."Money" = @amount AND box."Money" >= 0
                  AND wallet."Money" <= 2000000000 - box."Money"
                  AND NOT EXISTS (SELECT 1 FROM data."Item" i WHERE i."ItemStorageId" = box."Id")
                RETURNING box."Id")
            DELETE FROM data."ItemStorage" box USING credited WHERE box."Id" = credited."Id"
            """,
            _ => """
                WITH coins AS (
                    SELECT i."Id", CASE
                      WHEN i."ItemSlot" = 0 THEN 0
                      WHEN i."Level" = 0 AND d."Group" = @jewelGroup AND d."Number" = @jewelNumber THEN 1
                      WHEN i."Level" BETWEEN 0 AND 2 AND EXISTS (
                        SELECT FROM config."JewelMix" mix JOIN config."ItemDefinition" single ON single."Id" = mix."SingleJewelId"
                        WHERE mix."MixedJewelId" = d."Id" AND single."Group" = @jewelGroup AND single."Number" = @jewelNumber)
                      THEN 10 * (1 + i."Level") ELSE 0 END AS units
                    FROM data."Item" i LEFT JOIN config."ItemDefinition" d ON d."Id" = i."DefinitionId"
                    WHERE i."ItemStorageId" = @box), recipient AS (
                    SELECT c."Id" FROM data."Character" c JOIN data."Account" a ON c."AccountId" = a."Id"
                    JOIN data."ItemStorage" box ON box."Id" = @box AND box."Money" = @amount
                    WHERE a."LoginName" = @account AND c."InventoryId" = @inventory
                      AND (SELECT sum(units) FROM coins) = @amount
                      AND NOT EXISTS (SELECT FROM coins WHERE units = 0)),
                moved AS (
                    UPDATE data."Item" i SET "ItemStorageId" = NULL FROM recipient
                    WHERE i."ItemStorageId" = @box RETURNING i."Id", recipient."Id" AS owner),
                delivered AS (
                    INSERT INTO data."WaitingItem" ("Id", "ItemId", "CharacterId", "AddedAt", "Reason")
                    SELECT gen_random_uuid(), "Id", owner, now(), 0 FROM moved RETURNING "Id")
                DELETE FROM data."ItemStorage" WHERE "Id" = @box
                  AND EXISTS (SELECT FROM recipient) AND (SELECT count(*) FROM delivered) = (SELECT count(*) FROM coins)
                """,
        };
        await using var command = new NpgsqlCommand(query, connection, transaction);
        if (token.Currency.Jewel() is { } jewel)
        {
            command.Parameters.AddWithValue("jewelGroup", (short)jewel.Group);
            command.Parameters.AddWithValue("jewelNumber", jewel.Number!.Value);
        }
        command.Parameters.Add("inventory", NpgsqlTypes.NpgsqlDbType.Uuid).Value = (object?)inventoryId ?? DBNull.Value;
        command.Parameters.AddWithValue("character", token.Character);
        command.Parameters.AddWithValue("account", token.Account);
        command.Parameters.AddWithValue("box", token.BoxId);
        command.Parameters.AddWithValue("amount", token.Amount);
        await command.ExecuteNonQueryAsync().ConfigureAwait(false);
        await transaction.CommitAsync().ConfigureAwait(false);
    }

    public ValueTask DisposeAsync() => connection.DisposeAsync();
}
