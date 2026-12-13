// <copyright file="ColiseumRecords.cs" company="MUnique">
// Licensed under the MIT License. See LICENSE file in the project root for full license information.
// </copyright>

namespace MUnique.OpenMU.GameLogic.Hunting.Coliseum;

using System.Net.Http.Json;
using System.Text.Json.Nodes;
using MUnique.OpenMU.GameLogic.CashShop;
using Npgsql;

/// <summary>The fights in the database (`mu_plugins.coliseum_fight`): their stakes, results and the ranking.</summary>
internal static class ColiseumRecords
{
    private static readonly HttpClient Presence = new()
    {
        BaseAddress = new Uri("http://127.0.0.1:" + (Environment.GetEnvironmentVariable("PRESENCE_PORT") ?? "3001")),
        Timeout = TimeSpan.FromSeconds(2),
    };

    /// <summary>The address both players play from, when they share one, or null.</summary>
    /// <remarks>
    /// Browser players all reach the game server through the proxy on this box, so their connection's own address
    /// is the proxy's. The proxy's presence answer has the real one.
    /// </remarks>
    public static async ValueTask<string?> SharedIpAsync(Player first, Player second)
    {
        var mine = await IpsAsync(first).ConfigureAwait(false);
        var theirs = await IpsAsync(second).ConfigureAwait(false);
        return mine.Intersect(theirs).Order(StringComparer.Ordinal).FirstOrDefault();
    }

    /// <summary>Why the two can't fight today (see `coliseum_refusal`), or null.</summary>
    public static async ValueTask<string?> RefusalAsync(Player first, Player second, string? sharedIp)
    {
        await using var db = new NpgsqlConnection(PlaytimeRewardsPlugIn.ConnectionString.Value);
        await db.OpenAsync().ConfigureAwait(false);
        await using var cmd = new NpgsqlCommand("SELECT mu_plugins.coliseum_refusal(@first,@second,@ip)", db);
        cmd.Parameters.AddWithValue("first", first.SelectedCharacter!.Id);
        cmd.Parameters.AddWithValue("second", second.SelectedCharacter!.Id);
        cmd.Parameters.AddWithValue("ip", (object?)sharedIp ?? DBNull.Value);
        return await cmd.ExecuteScalarAsync().ConfigureAwait(false) as string;
    }

    /// <summary>Saves a new fight and takes the stake of both fighters.</summary>
    public static async ValueTask StartAsync(Guid fight, Player first, Player second, int stake, string? sharedIp)
    {
        await using (var db = new NpgsqlConnection(PlaytimeRewardsPlugIn.ConnectionString.Value))
        {
            await db.OpenAsync().ConfigureAwait(false);
            await using var cmd = new NpgsqlCommand("SELECT mu_plugins.coliseum_start(@fight,@first,@second,@stake,@ip)", db);
            cmd.Parameters.AddWithValue("ip", (object?)sharedIp ?? DBNull.Value);
            cmd.Parameters.AddWithValue("fight", fight);
            cmd.Parameters.AddWithValue("first", first.SelectedCharacter!.Id);
            cmd.Parameters.AddWithValue("second", second.SelectedCharacter!.Id);
            cmd.Parameters.AddWithValue("stake", stake);
            await cmd.ExecuteNonQueryAsync().ConfigureAwait(false);
        }

        if (stake > 0)
        {
            await first.ApplyPendingCashShopCoinGrantsAsync().ConfigureAwait(false);
            await second.ApplyPendingCashShopCoinGrantsAsync().ConfigureAwait(false);
        }
    }

    /// <summary>Ends a fight and pays its stakes. The outcome is the winning side (1 or 2), 0 for a draw.</summary>
    public static async ValueTask FinishAsync(Guid fight, int firstWins, int secondWins, int outcome, IEnumerable<Player> fighters)
    {
        await using (var db = new NpgsqlConnection(PlaytimeRewardsPlugIn.ConnectionString.Value))
        {
            await db.OpenAsync().ConfigureAwait(false);
            await using var cmd = new NpgsqlCommand("SELECT mu_plugins.coliseum_settle(@fight,@first,@second,@outcome)", db);
            cmd.Parameters.AddWithValue("fight", fight);
            cmd.Parameters.AddWithValue("first", (short)firstWins);
            cmd.Parameters.AddWithValue("second", (short)secondWins);
            cmd.Parameters.AddWithValue("outcome", (short)outcome);
            await cmd.ExecuteNonQueryAsync().ConfigureAwait(false);
        }

        // A fighter or bettor who left gets its coins at the next login.
        foreach (var fighter in fighters)
        {
            if (!fighter.PlayerState.CurrentState.IsDisconnectedOrFinished())
            {
                await fighter.ApplyPendingCashShopCoinGrantsAsync().ConfigureAwait(false);
            }
        }
    }

    /// <summary>Saves the bet of a spectator on a side (1 or 2) and takes its coins.</summary>
    /// <returns>False when the character already bet on this fight.</returns>
    public static async ValueTask<bool> BetAsync(Guid fight, Player player, int side, int amount)
    {
        bool placed;
        await using (var db = new NpgsqlConnection(PlaytimeRewardsPlugIn.ConnectionString.Value))
        {
            await db.OpenAsync().ConfigureAwait(false);
            await using var cmd = new NpgsqlCommand("SELECT mu_plugins.coliseum_bet(@fight,@actor,@side,@amount)", db);
            cmd.Parameters.AddWithValue("fight", fight);
            cmd.Parameters.AddWithValue("actor", player.SelectedCharacter!.Id);
            cmd.Parameters.AddWithValue("side", (short)side);
            cmd.Parameters.AddWithValue("amount", amount);
            placed = (bool)(await cmd.ExecuteScalarAsync().ConfigureAwait(false))!;
        }

        if (placed)
        {
            await player.ApplyPendingCashShopCoinGrantsAsync().ConfigureAwait(false);
        }

        return placed;
    }

    public static async ValueTask<JsonObject> GetLeaderboardAsync(Guid character, bool weekly)
    {
        await using var db = new NpgsqlConnection(PlaytimeRewardsPlugIn.ConnectionString.Value);
        await db.OpenAsync().ConfigureAwait(false);
        await using var cmd = new NpgsqlCommand("SELECT mu_plugins.coliseum_leaderboard(@actor,@weekly)::text", db);
        cmd.Parameters.AddWithValue("actor", character);
        cmd.Parameters.AddWithValue("weekly", weekly);
        return JsonNode.Parse((string)(await cmd.ExecuteScalarAsync().ConfigureAwait(false))!)!.AsObject();
    }

    private static async ValueTask<IReadOnlyList<string>> IpsAsync(Player player)
    {
        if (player.Account?.LoginName is { } login)
        {
            try
            {
                var answer = await Presence.GetFromJsonAsync<JsonObject>("/presence/" + Uri.EscapeDataString(login)).ConfigureAwait(false);
                if (answer?["ips"] is JsonArray ips && ips.Count > 0)
                {
                    return ips.Select(ip => ip?.GetValue<string>()).OfType<string>().ToList();
                }
            }
            catch (Exception ex) when (ex is HttpRequestException or TaskCanceledException or System.Text.Json.JsonException)
            {
                // No proxy (a player on the .exe, a test): the connection's own address below.
            }
        }

        // The proxy's own address says nothing about the player.
        return (player as IHasIpAddress)?.IpAddress is { } own && own != "127.0.0.1" && own != "::1" ? [own] : [];
    }
}
