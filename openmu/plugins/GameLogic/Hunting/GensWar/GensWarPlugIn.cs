// <copyright file="GensWarPlugIn.cs" company="MUnique">
// Licensed under the MIT License. See LICENSE file in the project root for full license information.
// </copyright>

namespace MUnique.OpenMU.GameLogic.Hunting.GensWar;

using System.Collections.Concurrent;
using System.Runtime.InteropServices;
using System.Text.Json;
using System.Text.Json.Nodes;
using Microsoft.Extensions.Logging;
using MUnique.OpenMU.AttributeSystem;
using MUnique.OpenMU.DataModel.Entities;
using MUnique.OpenMU.GameLogic.Attributes;
using MUnique.OpenMU.GameLogic.Gens;
using MUnique.OpenMU.GameLogic.Offline;
using MUnique.OpenMU.GameLogic.PlugIns;
using MUnique.OpenMU.GameLogic.PlugIns.PeriodicTasks;
using MUnique.OpenMU.GameLogic.Views.Modules;
using MUnique.OpenMU.PlugIns;
using Npgsql;

/// <summary>
/// The weekly war of the gens in Vulcanus (owner, 14 December 2026): the contribution points the members win there count
/// for their gens in the week from Monday (São Paulo). The members of the gens which won the last week get more experience
/// and more item drops during this week. The board of the Events window comes from <c>mu_plugins.gens_war_board</c>.
/// </summary>
[PlugIn]
[Guid("e8a14c7b-3f62-4d95-b0e1-7c2a9d5f4b18")]
[Display(Name = "MekkaMU gens war", Description = "Weekly war of the gens in Vulcanus: the points of each gens, the ranking, and the bonus of the last week's winner.")]
public sealed class GensWarPlugIn : IGensContributionChangedPlugIn, IPlayerStateChangedPlugIn, IPeriodicTaskPlugIn, IExperienceCalculationPlugIn,
    ISupportCustomConfiguration<GensWarSettings>, ISupportDefaultCustomConfiguration
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);

    private static GensWarSettings rules = new();

    /// <summary>The gens which won the last week: 1 Duprian, 2 Vanert, 0 none. Read again every minute.</summary>
    private static volatile int winner;

    /// <summary>The bonus elements of the players which have the winner's bonus.</summary>
    private static readonly ConcurrentDictionary<Player, (IElement Element, AttributeDefinition Attribute)[]> Bonuses = new();

    private readonly PerServerSchedule _schedule = new();

    public GensWarSettings? Configuration
    {
        get => rules;
        set => rules = value ?? new GensWarSettings();
    }

    /// <summary>The gens which won the last week; <see cref="GensType.None"/>, when nobody did.</summary>
    internal static GensType Winner => (GensType)winner;

    public object CreateDefaultConfig() => new GensWarSettings();

    /// <summary>The gens of the named online characters which are in one (1 Duprian, 2 Vanert), for their name balloon.</summary>
    public static Dictionary<string, int> GensOf(Player player, IEnumerable<string> names)
    {
        var result = new Dictionary<string, int>();
        foreach (var name in names.Distinct().Take(16))
        {
            if (player.GameContext.GetPlayerByCharacterName(name) is { SelectedCharacter: { } character } other
                && other.GetGens() is var gens and not GensType.None)
            {
                result[character.Name] = (int)gens;
            }
        }

        return result;
    }

    public void ForceStart() => this._schedule.ForceStart();

    /// <summary>The Gens window: both gens' points of this and the last week, the winner and its bonus, and the ranking.</summary>
    public static async ValueTask<JsonObject> BoardAsync(Guid actor)
    {
        await using var db = new NpgsqlConnection(PlaytimeRewardsPlugIn.ConnectionString.Value);
        await db.OpenAsync().ConfigureAwait(false);
        await using var cmd = new NpgsqlCommand("SELECT mu_plugins.gens_war_board(@actor,@top)::text", db);
        cmd.Parameters.AddWithValue("actor", actor);
        cmd.Parameters.AddWithValue("top", Math.Clamp(rules.RankingSize, 1, 50));
        var board = JsonNode.Parse((string)(await cmd.ExecuteScalarAsync().ConfigureAwait(false))!)!.AsObject();
        board["bonus"] = new JsonObject { ["experience"] = rules.ExperiencePercent, ["drop"] = rules.DropPercent };
        return board;
    }

    public async ValueTask GensContributionChangedAsync(Player player, GensType gens, int change, bool byMonsterKill)
    {
        if (change <= 0 || player is OfflinePlayer || player.Account is not { IsBot: false } || player.SelectedCharacter is not { } character)
        {
            return;
        }

        try
        {
            await using var db = new NpgsqlConnection(PlaytimeRewardsPlugIn.ConnectionString.Value);
            await db.OpenAsync().ConfigureAwait(false);
            await using var cmd = new NpgsqlCommand("SELECT mu_plugins.gens_war_add(@actor,@gens,@amount)", db);
            cmd.Parameters.AddWithValue("actor", character.Id);
            cmd.Parameters.AddWithValue("gens", (short)gens);
            cmd.Parameters.AddWithValue("amount", change);
            await cmd.ExecuteNonQueryAsync().ConfigureAwait(false);
        }
        catch (Exception ex)
        {
            player.Logger.LogError(ex, "Could not record the gens war points of {character}.", character.Name);
        }
    }

    public ValueTask PlayerStateChangedAsync(Player player, State previousState, State currentState)
    {
        if (currentState == PlayerState.EnteredWorld && previousState == PlayerState.CharacterSelection)
        {
            UpdateBonus(player);

            // The client's hero channel is ready a moment after the world is entered; a packet before it is lost.
            _ = Task.Run(async () =>
            {
                await Task.Delay(TimeSpan.FromSeconds(5)).ConfigureAwait(false);
                if (player.PlayerState.CurrentState == PlayerState.EnteredWorld)
                {
                    await ShowBonusAsync(player).ConfigureAwait(false);
                }
            });
        }
        else if (previousState == PlayerState.EnteredWorld
                 && (currentState == PlayerState.CharacterSelection || currentState.IsDisconnectedOrFinished()))
        {
            RemoveBonus(player);
        }

        return ValueTask.CompletedTask;
    }

    /// <summary>
    /// The winner's experience (owner, 21 December 2026): like the class bonus of a party, a flat share of the experience at
    /// the server's rate, added on top whatever the VIP, Happy Hour and item bonuses are: 20% raises a rate of 100 by 20.
    /// </summary>
    public ValueTask CalculateExperienceAsync(Player player, ExperienceCalculationArgs args)
    {
        args.Experience += args.BaseExperience * ExperienceShare(player);
        return ValueTask.CompletedTask;
    }

    /// <summary>The share of the server's rate the player's gens war bonus adds (0.2 for 20%), or 0 without it.</summary>
    internal static double ExperienceShare(Player player) => Bonuses.ContainsKey(player) ? Math.Max(0, rules.ExperiencePercent) / 100.0 : 0;

    /// <summary>Reads the winner every minute, and gives or takes the bonus of the players whose gens changed.</summary>
    public async ValueTask ExecuteTaskAsync(GameContext gameContext)
    {
        if (!this._schedule.TryStartRun(gameContext, TimeSpan.FromMinutes(1)))
        {
            return;
        }

        try
        {
            await using var db = new NpgsqlConnection(PlaytimeRewardsPlugIn.ConnectionString.Value);
            await db.OpenAsync().ConfigureAwait(false);
            await using var cmd = new NpgsqlCommand("SELECT mu_plugins.gens_war_winner()", db);
            winner = Convert.ToInt32(await cmd.ExecuteScalarAsync().ConfigureAwait(false));
        }
        catch (Exception ex)
        {
            gameContext.LoggerFactory.CreateLogger<GensWarPlugIn>().LogError(ex, "Could not read the winner of the gens war.");
            return;
        }

        await gameContext.ForEachPlayerAsync(async player =>
        {
            if (player.SelectedCharacter is not null && !player.PlayerState.CurrentState.IsDisconnectedOrFinished()
                && player.PlayerState.CurrentState != PlayerState.CharacterSelection && UpdateBonus(player))
            {
                await ShowBonusAsync(player).ConfigureAwait(false);
            }
        }).ConfigureAwait(false);
    }

    /// <summary>
    /// MekkaMU (owner, 21 December 2026): the bonus shows in the hero's buff bar. Tells the client the gens whose bonus the
    /// hero has now (0 for none), with its experience and drop.
    /// </summary>
    private static async ValueTask ShowBonusAsync(Player player)
    {
        if (player is OfflinePlayer)
        {
            return;
        }

        var gens = Bonuses.ContainsKey(player) ? winner : 0;
        var payload = JsonSerializer.SerializeToUtf8Bytes(new { gensBonus = new { gens, experience = rules.ExperiencePercent, drop = rules.DropPercent } }, Json);
        try
        {
            await player.InvokeViewPlugInAsync<IModulePacketViewPlugIn>(view => view.SendModulePacketAsync("hero", payload)).ConfigureAwait(false);
        }
        catch (Exception ex)
        {
            player.Logger.LogDebug(ex, "Could not show the gens war bonus.");
        }
    }

    /// <summary>Gives the winner's bonus to a member of the winning gens, and takes it from everyone else. True when it changed.</summary>
    private static bool UpdateBonus(Player player)
    {
        var wins = winner != 0 && player.GetGens() == Winner && player is not OfflinePlayer;
        if (wins == Bonuses.ContainsKey(player) || player.Attributes is not { } attributes)
        {
            return false;
        }

        if (!wins)
        {
            RemoveBonus(player);
            return true;
        }

        // The experience is a flat share of the server's rate (CalculateExperienceAsync), like the party's class bonus.
        var elements = new (IElement Element, AttributeDefinition Attribute)[]
        {
            (new ConstantElement(rules.DropPercent / 100f, AggregateType.AddRaw), Stats.BonusItemDropRate),
        };
        foreach (var (element, attribute) in elements)
        {
            attributes.AddElement(element, attribute);
        }

        Bonuses[player] = elements;
        return true;
    }

    private static void RemoveBonus(Player player)
    {
        if (!Bonuses.TryRemove(player, out var elements))
        {
            return;
        }

        foreach (var (element, attribute) in elements)
        {
            player.Attributes?.RemoveElement(element, attribute);
        }
    }
}
