// <copyright file="AchievementPlugIn.cs" company="MUnique">
// Licensed under the MIT License. See LICENSE file in the project root for full license information.
// </copyright>

namespace MUnique.OpenMU.GameLogic.Hunting.Achievements;

using System.Collections.Concurrent;
using System.Runtime.CompilerServices;
using System.Runtime.InteropServices;
using Microsoft.Extensions.Logging;
using MUnique.OpenMU.DataModel.Entities;
using MUnique.OpenMU.GameLogic.MiniGames;
using MUnique.OpenMU.GameLogic.NPC;
using MUnique.OpenMU.GameLogic.Offline;
using MUnique.OpenMU.GameLogic.PlugIns;
using MUnique.OpenMU.GameLogic.PlugIns.PeriodicTasks;
using MUnique.OpenMU.PlugIns;
using Npgsql;

/// <summary>
/// Counts what the achievements need and puts on the title of each character. Kills of the Spots monsters and of the
/// mini-bosses count for every character which got experience from them, and the Zen collected from monsters;
/// both wait in memory and are written every 20 seconds. Mini games and player kills are written at once.
/// Characters of the offline MU Helper and bots count nothing. Bosses, the tower and the Coliseum come from their own records.
/// </summary>
[PlugIn]
[Guid("c4a7e2d9-1b3f-4e86-a5c0-7d2e9f4b1a63")]
[Display(Name = "MekkaMU achievements", Description = "Achievements with three stars (jewels, WCoin, title) for resets, the tower, Zen, the Spots monsters, mini-bosses, bosses, PK, the Coliseum, the events and the jewels; titles with bonuses shown above the name.")]
public sealed class AchievementPlugIn : IPlayerGainedExperiencePlugIn, IMiniGameEndedPlugIn, IPlayerMoneyEarnedPlugIn, IPlayerKillCountedPlugIn,
    IMonsterItemDroppedPlugIn, ICashShopPackageBoughtPlugIn, IPlayerStateChangedPlugIn, IPeriodicTaskPlugIn, ISupportCustomConfiguration<AchievementSettings>, ISupportDefaultCustomConfiguration
{
    private static AchievementSettings rules = new();

    private readonly PerServerSchedule _schedule = new();

    /// <summary>The counts which are not written yet, by character.</summary>
    private static readonly ConcurrentDictionary<Guid, ConcurrentDictionary<(string Kind, short Target), long>> Pending = new();

    /// <summary>The items monsters dropped: only these count as jewels picked up from the ground, not what players drop.</summary>
    private static readonly ConditionalWeakTable<Item, object> MonsterDrops = new();

    internal static AchievementSettings Rules => rules;

    public AchievementSettings? Configuration
    {
        get => rules;
        set => rules = value ?? new AchievementSettings();
    }

    public object CreateDefaultConfig() => new AchievementSettings();

    public void ForceStart() => this._schedule.ForceStart();

    public ValueTask PlayerGainedExperienceAsync(Player player, int experience, IAttackable killedObject, bool isMasterExperience)
    {
        if (killedObject is Monster { SummonedBy: null } monster && Counts(player) && player.CurrentMiniGame is null
            && !Tower.TowerContext.IsTower(monster.CurrentMap)
            && AchievementCatalog.CountedMonsters(player.GameContext.Configuration, rules).Contains(monster.Definition.Number))
        {
            Add(player, "kill", monster.Definition.Number, 1);
        }

        return ValueTask.CompletedTask;
    }

    public void MoneyEarned(Player player, int amount)
    {
        if (amount > 0 && Counts(player))
        {
            Add(player, "zen", 0, amount);
        }
    }

    public ValueTask MiniGameEndedAsync(MiniGameContext miniGame, Player? winner, IReadOnlyCollection<Player> finishers)
    {
        var type = (short)miniGame.Definition.Type;
        foreach (var player in finishers.Where(Counts))
        {
            var character = player.SelectedCharacter!.Id;
            Write(player, "SELECT mu_plugins.achievement_add(@actor, ARRAY['event'], ARRAY[@target]::smallint[], ARRAY[1]::bigint[])", cmd =>
            {
                cmd.Parameters.AddWithValue("actor", character);
                cmd.Parameters.AddWithValue("target", type);
            });
        }

        return ValueTask.CompletedTask;
    }

    public ValueTask PlayerKillCountedAsync(Player killer, Player killed)
    {
        if (Counts(killer) && killed.Account is { IsBot: false } && killed.SelectedCharacter is { } victim)
        {
            var character = killer.SelectedCharacter!.Id;
            Write(killer, "SELECT mu_plugins.achievement_pk(@killer,@victim)", cmd =>
            {
                cmd.Parameters.AddWithValue("killer", character);
                cmd.Parameters.AddWithValue("victim", victim.Id);
            });
        }

        return ValueTask.CompletedTask;
    }

    public ValueTask MonsterItemDroppedAsync(AttackableNpcBase monster, Player killer, DroppedItem droppedItem)
    {
        if (JewelOf(droppedItem.Item) is not null)
        {
            MonsterDrops.AddOrUpdate(droppedItem.Item, monster);
        }

        return ValueTask.CompletedTask;
    }

    public async ValueTask PlayerStateChangedAsync(Player player, State previousState, State currentState)
    {
        if (currentState == PlayerState.EnteredWorld && previousState == PlayerState.CharacterSelection)
        {
            player.PlayerPickedUpItem -= OnPickedUpAsync;
            player.PlayerPickedUpItem += OnPickedUpAsync;
            await AchievementTitles.LoadAsync(player).ConfigureAwait(false);
        }
        else if (previousState == PlayerState.EnteredWorld && currentState != PlayerState.EnteredWorld
                 && (currentState == PlayerState.CharacterSelection || currentState.IsDisconnectedOrFinished()))
        {
            player.PlayerPickedUpItem -= OnPickedUpAsync;
            AchievementTitles.Forget(player);
            if (player.SelectedCharacter is { } character)
            {
                await FlushAsync(player, character.Id).ConfigureAwait(false);
            }
        }
    }

    public async ValueTask ExecuteTaskAsync(GameContext gameContext)
    {
        if (!this._schedule.TryStartRun(gameContext, TimeSpan.FromSeconds(20)))
        {
            return;
        }

        foreach (var character in Pending.Keys)
        {
            await FlushAsync(null, character).ConfigureAwait(false);
        }
    }

    /// <summary>Writes the waiting counts of the character, so that the achievements window shows them.</summary>
    internal static ValueTask FlushAsync(Player? player, Guid character)
    {
        if (!Pending.TryRemove(character, out var counts) || counts.IsEmpty)
        {
            return ValueTask.CompletedTask;
        }

        var entries = counts.ToArray();
        return WriteNowAsync(player, "SELECT mu_plugins.achievement_add(@actor,@kinds,@targets,@amounts)", cmd =>
        {
            cmd.Parameters.AddWithValue("actor", character);
            cmd.Parameters.AddWithValue("kinds", entries.Select(e => e.Key.Kind).ToArray());
            cmd.Parameters.AddWithValue("targets", entries.Select(e => e.Key.Target).ToArray());
            cmd.Parameters.AddWithValue("amounts", entries.Select(e => e.Value).ToArray());
        });
    }

    /// <summary>
    /// The jewel of an item (1 Bless, 2 Soul, 3 Life, 4 Creation, 5 Guardian, 6 Harmony, 7 Chaos, as mu_plugins.achievement_jewel)
    /// and how many it holds: one loose, ten a level from ten at level 0 packed. Null for anything else.
    /// </summary>
    internal static (short Jewel, int Amount)? JewelOf(Item item)
    {
        if (item.Definition is not { } definition)
        {
            return null;
        }

        short? loose = (definition.Group, definition.Number) switch
        {
            (14, 13) => 1, (14, 14) => 2, (14, 16) => 3, (14, 22) => 4, (14, 31) => 5, (14, 42) => 6, (12, 15) => 7, _ => null,
        };
        if (loose is { } jewel)
        {
            return (jewel, 1);
        }

        short? packed = (definition.Group, definition.Number) switch
        {
            (12, 30) => 1, (12, 31) => 2, (12, 136) => 3, (12, 137) => 4, (12, 138) => 5, (12, 140) => 6, (12, 141) => 7, _ => null,
        };
        return packed is { } bundle ? (bundle, (item.Level + 1) * 10) : null;
    }

    // A jewel counts when the character picks up what a monster dropped; jewels dropped by players (trade by the ground) don't.
    private static ValueTask OnPickedUpAsync((Player Player, ILocateable Item) args)
    {
        if (args.Item is DroppedItem dropped && MonsterDrops.TryGetValue(dropped.Item, out _) && Counts(args.Player)
            && JewelOf(dropped.Item) is { } jewel)
        {
            MonsterDrops.Remove(dropped.Item);
            Add(args.Player, "jewel", jewel.Jewel, jewel.Amount);
        }

        return ValueTask.CompletedTask;
    }

    /// <summary>The WCoin spent in the WCoin shop counts for the character who bought, a gift too.</summary>
    public ValueTask PackageBoughtAsync(Player player, DataModel.Configuration.CashShopPackage package, IReadOnlyCollection<DataModel.Configuration.CashShopProduct> products, int price, string? giftRecipientName)
    {
        if (package.CoinType == DataModel.Configuration.CashShopCoinType.WCoinC)
        {
            Spent(player, "wcoin", price);
        }

        return ValueTask.CompletedTask;
    }

    /// <summary>
    /// Counts for the character: `wcoin` the WCoin spent (shop, Moss and Bicheiro), `casino` Moss's spins and `bicho` the
    /// Bicheiro's bets; the casino and the Bicheiro call it once their bet is saved.
    /// </summary>
    internal static void Spent(Player player, string kind, long amount)
    {
        if (amount > 0 && Counts(player))
        {
            Add(player, kind, 0, amount);
        }
    }

    /// <summary>Counts zen won outside the money drops, such as a Billion Coin from the casino.</summary>
    internal static void ZenGained(Player player, long amount)
    {
        if (amount > 0 && Counts(player))
        {
            Add(player, "zen", 0, amount);
        }
    }

    /// <summary>Only people at the keyboard count: no bots and no characters of the offline MU Helper.</summary>
    private static bool Counts(Player player)
        => player is not OfflinePlayer && player.Account is { IsBot: false } && player.SelectedCharacter is not null;

    private static void Add(Player player, string kind, short target, long amount)
    {
        Pending.GetOrAdd(player.SelectedCharacter!.Id, _ => new()).AddOrUpdate((kind, target), amount, (_, total) => total + amount);
    }

    // The game doesn't wait for the database. A failed write loses its counts and is logged.
    private static void Write(Player player, string query, Action<NpgsqlCommand> bind)
    {
        _ = Task.Run(async () => await WriteNowAsync(player, query, bind).ConfigureAwait(false));
    }

    private static async ValueTask WriteNowAsync(Player? player, string query, Action<NpgsqlCommand> bind)
    {
        try
        {
            await using var db = new NpgsqlConnection(PlaytimeRewardsPlugIn.ConnectionString.Value);
            await db.OpenAsync().ConfigureAwait(false);
            await using var cmd = new NpgsqlCommand(query, db);
            bind(cmd);
            await cmd.ExecuteNonQueryAsync().ConfigureAwait(false);
        }
        catch (Exception ex)
        {
            player?.Logger.LogError(ex, "Could not record an achievement count: {query}", query);
        }
    }
}
