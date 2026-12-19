// <copyright file="AchievementBoard.cs" company="MUnique">
// Licensed under the MIT License. See LICENSE file in the project root for full license information.
// </copyright>

namespace MUnique.OpenMU.GameLogic.Hunting.Achievements;

using System.Text.Json;
using System.Text.Json.Nodes;
using MUnique.OpenMU.GameLogic.Attributes;
using MUnique.OpenMU.GameLogic.CashShop;
using MUnique.OpenMU.GameLogic.WaitingItems;
using MUnique.OpenMU.Persistence;
using Npgsql;

/// <summary>The achievements tab of the VIP window: the progress, the prizes, the titles, and the titles of other players.</summary>
internal static class AchievementBoard
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);

    /// <summary>The progress of every achievement of the player's character, with the waiting counts written first.</summary>
    public static async ValueTask<IReadOnlyList<AchievementProgress>> ProgressAsync(Player player)
    {
        var counts = await ReadAsync(player).ConfigureAwait(false);
        return Evaluate(player, counts);
    }

    /// <summary>The achievement whose title the character chose, and the progress of every achievement.</summary>
    public static async ValueTask<(string? Title, IReadOnlyList<AchievementProgress> Progress)> TitleAsync(Player player)
    {
        var counts = await ReadAsync(player).ConfigureAwait(false);
        return (counts.Title, Evaluate(player, counts));
    }

    /// <summary>The tab's state.</summary>
    public static async ValueTask<object> StateAsync(Player player)
    {
        var counts = await ReadAsync(player).ConfigureAwait(false);
        var progress = Evaluate(player, counts);
        var maps = player.GameContext.Configuration.Maps
            .Where(map => progress.Any(p => p.Entry.Map == map.Number))
            .ToDictionary(map => map.Number.ToString(), map => map.Name.GetTranslation(player.Culture) ?? map.Name.ToString());
        return new
        {
            achievements = progress.Select(p => new
            {
                id = p.Entry.Id,
                kind = p.Entry.Kind.ToString(),
                amount = p.Amount,
                goals = p.Goals,
                stars = p.Stars,
                claimed = Enumerable.Range(1, p.Goals.Length).Where(star => counts.Claims.Contains((p.Entry.Id, star))).ToArray(),
                prizes = p.Entry.Stars.Take(p.Goals.Length).Select(star => new
                {
                    wcoin = star.WCoin,
                    items = star.Items.Select(item => new[] { item.Group, item.Number, item.Level, item.Count }),
                }),
                title = p.Entry.Title is { } title ? Describe(title) : null,
                monster = p.Entry.Monster < 0 ? (short?)null : p.Entry.Monster,
                map = p.Entry.Map < 0 ? (short?)null : p.Entry.Map,
                tier = p.Entry.Tier < 0 ? (int?)null : p.Entry.Tier,
                name = p.Entry.Name is { } name ? name.GetTranslation(player.Culture) ?? name.ToString() : null,
            }),
            title = AchievementTitles.Of(player)?.Achievement,
            maps,
        };
    }

    /// <summary>Takes the prize of a star. Returns why not, or null.</summary>
    public static async ValueTask<string?> ClaimAsync(Player player, string? achievement, int star)
    {
        if (player.SelectedCharacter is not { } character)
        {
            return "unknown";
        }

        var counts = await ReadAsync(player).ConfigureAwait(false);
        var progress = Evaluate(player, counts)
            .FirstOrDefault(p => p.Entry.Id == achievement);
        if (progress is null || star < 1 || star > progress.Goals.Length || star > progress.Entry.Stars.Count)
        {
            return "unknown";
        }

        var prize = progress.Entry.Stars[star - 1];
        if (progress.Stars < star)
        {
            return "locked";
        }

        if (counts.Claims.Contains((progress.Entry.Id, star)) || (prize.WCoin <= 0 && prize.Items.Count == 0))
        {
            return "claimed";
        }

        Guid[]? queued;
        await using (var db = new NpgsqlConnection(PlaytimeRewardsPlugIn.ConnectionString.Value))
        {
            await db.OpenAsync().ConfigureAwait(false);
            await using var cmd = new NpgsqlCommand("SELECT mu_plugins.achievement_claim(@actor,@achievement,@star,@wcoin,@items::jsonb)", db);
            cmd.Parameters.AddWithValue("actor", character.Id);
            cmd.Parameters.AddWithValue("achievement", progress.Entry.Id);
            cmd.Parameters.AddWithValue("star", (short)star);
            cmd.Parameters.AddWithValue("wcoin", prize.WCoin);
            cmd.Parameters.AddWithValue("items", JsonSerializer.Serialize(prize.Items, Json));
            queued = await cmd.ExecuteScalarAsync().ConfigureAwait(false) as Guid[];
        }

        if (queued is null)
        {
            return "claimed";
        }

        // The prize is already in the database. Whatever fails here is delivered by the next login.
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

            if (prize.WCoin > 0)
            {
                await player.ApplyPendingCashShopCoinGrantsAsync().ConfigureAwait(false);
            }
        }).ConfigureAwait(false);
        return null;
    }

    /// <summary>Shows the title of an achievement whose last star the character reached above its name, or none with an empty id. The bonus of every earned title stays on.</summary>
    public static async ValueTask<string?> SetTitleAsync(Player player, string? achievement)
    {
        if (player.SelectedCharacter is not { } character)
        {
            return "unknown";
        }

        AchievementProgress? progress = null;
        if (!string.IsNullOrEmpty(achievement))
        {
            progress = (await ProgressAsync(player).ConfigureAwait(false)).FirstOrDefault(p => p.Entry.Id == achievement);
            if (progress is null || !progress.HasTitle)
            {
                return "locked";
            }
        }

        await using (var db = new NpgsqlConnection(PlaytimeRewardsPlugIn.ConnectionString.Value))
        {
            await db.OpenAsync().ConfigureAwait(false);
            await using var cmd = new NpgsqlCommand("SELECT mu_plugins.achievement_set_title(@actor,@achievement)", db);
            cmd.Parameters.AddWithValue("actor", character.Id);
            cmd.Parameters.AddWithValue("achievement", (object?)progress?.Entry.Id ?? DBNull.Value);
            await cmd.ExecuteNonQueryAsync().ConfigureAwait(false);
        }

        AchievementTitles.Show(player, progress);
        return null;
    }

    /// <summary>The titles of the named characters which are online and show one, for the names above their heads.</summary>
    public static Dictionary<string, object> Titles(Player player, IEnumerable<string> names)
    {
        var result = new Dictionary<string, object>();
        foreach (var name in names.Distinct().Take(16))
        {
            if (AchievementTitles.Of(name) is { } shown)
            {
                // The client names the monster in its own language.
                var monster = shown.Monster < 0 ? (short?)null : shown.Monster;
                result[shown.Name] = new { title = shown.Title.Id, monster };
            }
        }

        return result;
    }

    /// <summary>The progress of every achievement; every earned title's bonus is put on the player on the way.</summary>
    private static IReadOnlyList<AchievementProgress> Evaluate(Player player, AchievementCounts counts)
    {
        var progress = AchievementCatalog.Evaluate(AchievementCatalog.Get(player.GameContext.Configuration, AchievementPlugIn.Rules), counts, AchievementPlugIn.Rules.CollectionSkipsMaps);
        AchievementTitles.UpdateBonus(player, progress);
        return progress;
    }

    /// <summary>What the client shows of a title: its id and the bonus it gives.</summary>
    private static object Describe(AchievementTitle title) => new
    {
        id = title.Id,
        experience = title.ExperiencePercent,
        zen = title.ZenPercent,
        attack = title.Attack,
        defense = title.Defense,
        health = title.Health,
        mana = title.Mana,
    };

    private static async ValueTask<AchievementCounts> ReadAsync(Player player)
    {
        var character = player.SelectedCharacter ?? throw new InvalidOperationException("No character selected.");
        await AchievementPlugIn.FlushAsync(player, character.Id).ConfigureAwait(false);
        await using var db = new NpgsqlConnection(PlaytimeRewardsPlugIn.ConnectionString.Value);
        await db.OpenAsync().ConfigureAwait(false);
        await using var cmd = new NpgsqlCommand("SELECT mu_plugins.achievement_state(@actor)::text", db);
        cmd.Parameters.AddWithValue("actor", character.Id);
        var state = JsonNode.Parse((string)(await cmd.ExecuteScalarAsync().ConfigureAwait(false))!)!.AsObject();
        return new AchievementCounts
        {
            Counts = state["counts"]!.AsObject().ToDictionary(e => e.Key, e => e.Value!.GetValue<long>()),
            Bosses = state["bosses"]!.AsObject().ToDictionary(e => short.Parse(e.Key), e => e.Value!.GetValue<long>()),
            Tower = state["tower"]!.GetValue<long>(),
            Coliseum = state["coliseum"]!.GetValue<long>(),
            Resets = (long)(player.Attributes?[Stats.Resets] ?? 0),
            Claims = state["claims"]!.AsArray().Select(c => (c![0]!.GetValue<string>(), c[1]!.GetValue<int>())).ToHashSet(),
            Title = state["title"]?.GetValue<string>(),
        };
    }
}
