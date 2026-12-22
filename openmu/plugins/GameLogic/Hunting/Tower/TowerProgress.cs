// <copyright file="TowerProgress.cs" company="MUnique">
// Licensed under the MIT License. See LICENSE file in the project root for full license information.
// </copyright>

namespace MUnique.OpenMU.GameLogic.Hunting.Tower;

using System.Text.Json.Nodes;
using System.Text.Json;
using MUnique.OpenMU.DataModel.Entities;
using MUnique.OpenMU.GameLogic.CashShop;
using MUnique.OpenMU.GameLogic.WaitingItems;
using MUnique.OpenMU.Persistence;
using Npgsql;

/// <summary>The cleared floors of a character (`mu_plugins.tower_clear`), apart for the solo and the party tower.</summary>
internal static class TowerProgress
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);

    /// <summary>Gets the highest cleared floor, or 0, and whether the account already got the WCoin of the next one.</summary>
    public static async ValueTask<(int Best, bool Paid)> GetBestAsync(Guid character, bool party)
    {
        await using var db = new NpgsqlConnection(PlaytimeRewardsPlugIn.ConnectionString.Value);
        await db.OpenAsync().ConfigureAwait(false);
        await using var cmd = new NpgsqlCommand("SELECT best, mu_plugins.tower_paid(@actor, best + 1, @party) FROM mu_plugins.tower_best(@actor, @party) best", db);
        cmd.Parameters.AddWithValue("actor", character);
        cmd.Parameters.AddWithValue("party", party);
        await using var reader = await cmd.ExecuteReaderAsync().ConfigureAwait(false);
        await reader.ReadAsync().ConfigureAwait(false);
        return (reader.GetInt32(0), reader.GetBoolean(1));
    }

    public static async ValueTask<JsonObject> GetLeaderboardAsync(Guid character, bool party)
    {
        await using var db = new NpgsqlConnection(PlaytimeRewardsPlugIn.ConnectionString.Value);
        await db.OpenAsync().ConfigureAwait(false);
        await using var cmd = new NpgsqlCommand("SELECT mu_plugins.tower_leaderboard(@actor, @party)::text", db);
        cmd.Parameters.AddWithValue("actor", character);
        cmd.Parameters.AddWithValue("party", party);
        return JsonNode.Parse((string)(await cmd.ExecuteScalarAsync().ConfigureAwait(false))!)!.AsObject();
    }

    /// <summary>Saves the clear and its reward in one step, then hands the reward over.</summary>
    /// <returns>What was really given: the account gets the prize of a floor only once. Null, when the floor isn't the next one of the character.</returns>
    public static async ValueTask<TowerReward?> ClearAsync(Player player, Character character, int floor, TowerReward reward, bool party)
    {
        Guid[] queued;
        await using (var db = new NpgsqlConnection(PlaytimeRewardsPlugIn.ConnectionString.Value))
        {
            await db.OpenAsync().ConfigureAwait(false);
            await using var cmd = new NpgsqlCommand("SELECT paid, queued FROM mu_plugins.tower_clear_floor(@actor,@floor,@wcoin,@items::jsonb,@party)", db);
            cmd.Parameters.AddWithValue("party", party);
            cmd.Parameters.AddWithValue("actor", character.Id);
            cmd.Parameters.AddWithValue("floor", floor);
            cmd.Parameters.AddWithValue("wcoin", reward.WCoin);
            cmd.Parameters.AddWithValue("items", JsonSerializer.Serialize(reward.Items, Json));
            await using var reader = await cmd.ExecuteReaderAsync().ConfigureAwait(false);
            if (!await reader.ReadAsync().ConfigureAwait(false))
            {
                return null;
            }

            reward = reward with { WCoin = reader.GetInt32(0) };
            queued = reader.GetFieldValue<Guid[]>(1);

            // The account already took this floor's prize (owner, 22 December 2026: once for each account and tower).
            if (queued.Length == 0)
            {
                reward = reward with { Items = [] };
            }
        }

        // The reward is already in the database. Whatever fails here is delivered by the next login.
        await player.RunPersistenceExclusiveAsync(async () =>
        {
            if (player.SelectedCharacter != character)
            {
                return;
            }

            if (queued.Length > 0 && player.ShopStorage is { } storage)
            {
                using var guard = await storage.StoreLock.LockAsync().ConfigureAwait(false);
                await player.PersistenceContext.LoadQueuedRewardsAsync(character, queued, player.GameContext.Configuration.Items).ConfigureAwait(false);
                await player.DeliverWaitingItemsAsync().ConfigureAwait(false);
                await player.SaveProgressAsync().ConfigureAwait(false);
            }

            if (reward.WCoin > 0)
            {
                await player.ApplyPendingCashShopCoinGrantsAsync().ConfigureAwait(false);
            }
        }).ConfigureAwait(false);
        return reward;
    }
}
