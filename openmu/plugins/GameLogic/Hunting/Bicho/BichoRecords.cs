// <copyright file="BichoRecords.cs" company="MUnique">
// Licensed under the MIT License. See LICENSE file in the project root for full license information.
// </copyright>

namespace MUnique.OpenMU.GameLogic.Hunting.Bicho;

using Npgsql;

/// <summary>A bet of the account (any of its characters) on a day.</summary>
internal sealed record BichoBet(string Character, int Kind, int Guess, int Amount, int? Prize);

/// <summary>A winning bet of a draw.</summary>
internal sealed record BichoWinner(Guid Account, string Character, int Kind, int Guess, int Amount, int Prize);

/// <summary>A past draw: the number, what was bet and paid, and its biggest winners.</summary>
internal sealed record BichoDraw(DateOnly Day, int Round, int Number, long Staked, long Paid, IReadOnlyList<BichoWinner> Winners);

/// <summary>The bets and draws in the database (`mu_plugins.bicho_bet`, `mu_plugins.bicho_draw`, mekkamu-bicho.sql).</summary>
internal static class BichoRecords
{
    /// <summary>What the database answers to a bet.</summary>
    public enum BetResult
    {
        /// <summary>The bet was saved and its WCoin taken.</summary>
        Placed = 0,

        /// <summary>The account's limit of the day would be passed.</summary>
        DailyLimit = 1,

        /// <summary>The limit of the kind would be passed.</summary>
        KindLimit = 2,

        /// <summary>The day was drawn already.</summary>
        Closed = 3,
    }

    /// <summary>Saves a bet on a draw (a day and its round) and takes its WCoin as a pending coin grant.</summary>
    public static async ValueTask<BetResult> BetAsync(Guid character, DateOnly day, int round, int kind, int guess, int amount, int dailyLimit, int kindLimit)
    {
        await using var db = await OpenAsync().ConfigureAwait(false);
        await using var cmd = new NpgsqlCommand("SELECT mu_plugins.bicho_bet(@actor,@day,@round,@kind,@guess,@amount,@daily,@kindLimit)", db);
        cmd.Parameters.AddWithValue("actor", character);
        cmd.Parameters.AddWithValue("day", day);
        cmd.Parameters.AddWithValue("round", (short)round);
        cmd.Parameters.AddWithValue("kind", kind);
        cmd.Parameters.AddWithValue("guess", guess);
        cmd.Parameters.AddWithValue("amount", amount);
        cmd.Parameters.AddWithValue("daily", dailyLimit);
        cmd.Parameters.AddWithValue("kindLimit", kindLimit);
        return (BetResult)Convert.ToInt32(await cmd.ExecuteScalarAsync().ConfigureAwait(false));
    }

    /// <summary>The WCoin the account bet on the draws of a day, which its daily limit counts.</summary>
    public static async ValueTask<long> SpentAsync(Guid account, DateOnly day)
    {
        await using var db = await OpenAsync().ConfigureAwait(false);
        await using var cmd = new NpgsqlCommand("SELECT coalesce(sum(amount),0) FROM mu_plugins.bicho_bet WHERE account_id=@account AND day=@day", db);
        cmd.Parameters.AddWithValue("account", account);
        cmd.Parameters.AddWithValue("day", day);
        return Convert.ToInt64(await cmd.ExecuteScalarAsync().ConfigureAwait(false));
    }

    /// <summary>The account's bets on a draw, newest first.</summary>
    public static async ValueTask<List<BichoBet>> BetsAsync(Guid account, DateOnly day, int round)
    {
        await using var db = await OpenAsync().ConfigureAwait(false);
        await using var cmd = new NpgsqlCommand(
            "SELECT character_name, kind, guess, amount, prize FROM mu_plugins.bicho_bet WHERE account_id=@account AND day=@day AND round=@round ORDER BY placed_at DESC", db);
        cmd.Parameters.AddWithValue("account", account);
        cmd.Parameters.AddWithValue("day", day);
        cmd.Parameters.AddWithValue("round", (short)round);
        var bets = new List<BichoBet>();
        await using var reader = await cmd.ExecuteReaderAsync().ConfigureAwait(false);
        while (await reader.ReadAsync().ConfigureAwait(false))
        {
            bets.Add(new BichoBet(reader.GetString(0), reader.GetInt16(1), reader.GetInt32(2), reader.GetInt32(3), reader.IsDBNull(4) ? null : reader.GetInt32(4)));
        }

        return bets;
    }

    /// <summary>The last draws, newest first, each with its five biggest winners.</summary>
    public static async ValueTask<List<BichoDraw>> DrawsAsync(int count)
    {
        await using var db = await OpenAsync().ConfigureAwait(false);
        await using var cmd = new NpgsqlCommand(
            """
            SELECT d.day, d.round, d.number, d.staked, d.paid, w.account_id, w.character_name, w.kind, w.guess, w.amount, w.prize
            FROM (SELECT * FROM mu_plugins.bicho_draw ORDER BY day DESC, round DESC LIMIT @count) d
            LEFT JOIN LATERAL (SELECT * FROM mu_plugins.bicho_bet b WHERE b.day=d.day AND b.round=d.round AND b.prize>0 ORDER BY b.prize DESC LIMIT 5) w ON true
            ORDER BY d.day DESC, d.round DESC, w.prize DESC
            """, db);
        cmd.Parameters.AddWithValue("count", count);
        var draws = new List<BichoDraw>();
        await using var reader = await cmd.ExecuteReaderAsync().ConfigureAwait(false);
        while (await reader.ReadAsync().ConfigureAwait(false))
        {
            var day = DateOnly.FromDateTime(reader.GetDateTime(0));
            var round = reader.GetInt16(1);
            if (draws.Count == 0 || draws[^1].Day != day || draws[^1].Round != round)
            {
                draws.Add(new BichoDraw(day, round, reader.GetInt32(2), reader.GetInt64(3), reader.GetInt64(4), new List<BichoWinner>()));
            }

            if (!reader.IsDBNull(5))
            {
                ((List<BichoWinner>)draws[^1].Winners).Add(new BichoWinner(reader.GetGuid(5), reader.GetString(6), reader.GetInt16(7), reader.GetInt32(8), reader.GetInt32(9), reader.GetInt32(10)));
            }
        }

        return draws;
    }

    /// <summary>The draws up to the due one with bets and no number yet, oldest first.</summary>
    public static async ValueTask<List<(DateOnly Day, int Round)>> UndrawnAsync(DateOnly dueDay, int dueRound)
    {
        await using var db = await OpenAsync().ConfigureAwait(false);
        await using var cmd = new NpgsqlCommand(
            "SELECT DISTINCT b.day, b.round FROM mu_plugins.bicho_bet b WHERE (b.day, b.round) <= (@day, @round)"
            + " AND NOT EXISTS (SELECT FROM mu_plugins.bicho_draw d WHERE d.day=b.day AND d.round=b.round) ORDER BY 1, 2", db);
        cmd.Parameters.AddWithValue("day", dueDay);
        cmd.Parameters.AddWithValue("round", (short)dueRound);
        var draws = new List<(DateOnly Day, int Round)>();
        await using var reader = await cmd.ExecuteReaderAsync().ConfigureAwait(false);
        while (await reader.ReadAsync().ConfigureAwait(false))
        {
            draws.Add((DateOnly.FromDateTime(reader.GetDateTime(0)), reader.GetInt16(1)));
        }

        return draws;
    }

    /// <summary>True, when the draw has its number.</summary>
    public static async ValueTask<bool> IsDrawnAsync(DateOnly day, int round)
    {
        await using var db = await OpenAsync().ConfigureAwait(false);
        await using var cmd = new NpgsqlCommand("SELECT EXISTS (SELECT FROM mu_plugins.bicho_draw WHERE day=@day AND round=@round)", db);
        cmd.Parameters.AddWithValue("day", day);
        cmd.Parameters.AddWithValue("round", (short)round);
        return await cmd.ExecuteScalarAsync().ConfigureAwait(false) is true;
    }

    /// <summary>Draws a round of a day once and pays its winners; null when another server drew it first.</summary>
    public static async ValueTask<List<BichoWinner>?> DrawAsync(DateOnly day, int round, int number, IReadOnlyList<int> pays)
    {
        await using var db = await OpenAsync().ConfigureAwait(false);
        await using var transaction = await db.BeginTransactionAsync().ConfigureAwait(false);
        await using (var exists = new NpgsqlCommand("SELECT EXISTS (SELECT FROM mu_plugins.bicho_draw WHERE day=@day AND round=@round)", db, transaction))
        {
            exists.Parameters.AddWithValue("day", day);
            exists.Parameters.AddWithValue("round", (short)round);
            if (await exists.ExecuteScalarAsync().ConfigureAwait(false) is true)
            {
                return null;
            }
        }

        await using var cmd = new NpgsqlCommand("SELECT * FROM mu_plugins.bicho_draw(@day,@round,@number,@pays)", db, transaction);
        cmd.Parameters.AddWithValue("day", day);
        cmd.Parameters.AddWithValue("round", (short)round);
        cmd.Parameters.AddWithValue("number", number);
        cmd.Parameters.AddWithValue("pays", pays.ToArray());
        var winners = new List<BichoWinner>();
        await using (var reader = await cmd.ExecuteReaderAsync().ConfigureAwait(false))
        {
            while (await reader.ReadAsync().ConfigureAwait(false))
            {
                winners.Add(new BichoWinner(reader.GetGuid(0), reader.GetString(1), reader.GetInt16(2), reader.GetInt32(3), reader.GetInt32(4), reader.GetInt32(5)));
            }
        }

        await transaction.CommitAsync().ConfigureAwait(false);
        return winners;
    }

    private static async ValueTask<NpgsqlConnection> OpenAsync()
    {
        var db = new NpgsqlConnection(PlaytimeRewardsPlugIn.ConnectionString.Value);
        await db.OpenAsync().ConfigureAwait(false);
        return db;
    }
}
