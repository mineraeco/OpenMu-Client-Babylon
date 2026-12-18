// <copyright file="TowerPlugIn.cs" company="MUnique">
// Licensed under the MIT License. See LICENSE file in the project root for full license information.
// </copyright>

namespace MUnique.OpenMU.GameLogic.Hunting.Tower;

using System.Runtime.InteropServices;
using System.Text.Json;
using MUnique.OpenMU.DataModel.Configuration;
using MUnique.OpenMU.DataModel.Entities;
using MUnique.OpenMU.GameLogic.GuildWar;
using MUnique.OpenMU.GameLogic.MiniGames;
using MUnique.OpenMU.GameLogic.NPC;
using MUnique.OpenMU.GameLogic.PlayerActions.PlayerStore;
using MUnique.OpenMU.GameLogic.PlugIns;
using MUnique.OpenMU.GameLogic.Views.Modules;
using MUnique.OpenMU.PlugIns;
using Microsoft.Extensions.Logging;

/// <summary>
/// The entrance of the infinite tower: its NPC opens the window, and the window's buttons start a visit of the solo or
/// of the party tower. A party member who dies in the party tower comes back in its entrance.
/// </summary>
[PlugIn]
[Guid("6d1f2c58-3f0b-4b7e-8a55-91d3c7e0b482")]
[Display(Name = "MekkaMU infinite tower", Description = "A solo and a party tower with endless floors. The character continues at the floor where it lost, and each floor pays once.")]
public sealed class TowerPlugIn : IPlayerTalkToNpcPlugIn, IPlayerSpawnGateSelectionPlugIn, ISupportCustomConfiguration<TowerSettings>, ISupportDefaultCustomConfiguration
{
    private const short NpcNumber = 600;

    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);

    // The panel of the client module reads the rules of the plugin, which only the plugin manager creates.
    private static TowerSettings rules = new();

    public TowerSettings? Configuration
    {
        get => rules;
        set => rules = value ?? new TowerSettings();
    }

    public object CreateDefaultConfig() => new TowerSettings();

    public async ValueTask PlayerTalksToNpcAsync(Player player, NonPlayerCharacter npc, NpcTalkEventArgs eventArgs)
    {
        if (npc.Definition.Number != NpcNumber || player.SelectedCharacter is not { } character)
        {
            return;
        }

        eventArgs.HasBeenHandled = true;
        eventArgs.LeavesDialogOpen = true;
        var solo = await TowerProgress.GetBestAsync(character.Id, false).ConfigureAwait(false);
        var party = await TowerProgress.GetBestAsync(character.Id, true).ConfigureAwait(false);
        var entrance = GetEntrance(player, character, solo.Best, solo.Paid);
        await SendAsync(player, entrance with { Party = GetEntrance(player, character, party.Best, party.Paid) }).ConfigureAwait(false);
    }

    /// <inheritdoc />
    public ValueTask SelectSpawnGateAsync(Player player, SpawnGateSelectionArgs args)
    {
        // Only for a respawn after a death: a warp to the safezone leaves the tower.
        if (args.Gate is null && !player.IsAlive && player.CurrentMiniGame is TowerContext { IsParty: true, IsEnding: false } tower)
        {
            args.Gate = tower.Definition.Entrance;
        }

        return ValueTask.CompletedTask;
    }

    /// <summary>Sends a tower state which the client didn't ask for.</summary>
    internal static async ValueTask SendAsync(Player player, object status)
    {
        var payload = JsonSerializer.SerializeToUtf8Bytes(new { tower = status }, Json);
        await player.InvokeViewPlugInAsync<IModulePacketViewPlugIn>(view => view.SendModulePacketAsync("hero", payload)).ConfigureAwait(false);
    }

    /// <summary>
    /// Starts a visit at the first floor which the character didn't clear yet; in the party tower the party master starts it
    /// for every member near the Tower Keeper, at the lowest next floor among them.
    /// </summary>
    /// <returns>Null on success, or why the character can't enter.</returns>
    internal static async ValueTask<string?> EnterAsync(Player player, bool party)
    {
        if (player.OpenedNpc is not { Definition.Number: NpcNumber } keeper || player.SelectedCharacter is null || !player.IsAlive
            || player.CurrentMiniGame is not null)
        {
            return "failed";
        }

        List<Player> players = [player];
        if (party)
        {
            if (player.Party is not { } group)
            {
                return "noParty";
            }

            if (group.PartyMaster != player)
            {
                return "notMaster";
            }

            players = group.PartyList.OfType<Player>().ToList();
            if (players.Any(member => member.CurrentMap != keeper.CurrentMap || member.GetDistanceTo(keeper) > rules.PartyEntryRange || !member.IsAlive
                || member.CurrentMiniGame is not null || member.SelectedCharacter is null || (member != player && member.PlayerState.CurrentState != PlayerState.EnteredWorld)))
            {
                return "partyAway";
            }
        }
        else if (player.Party is not null)
        {
            return "party";
        }

        if (players.Any(member => member.GuildWarContext is { State: GuildWarState.Started or GuildWarState.Requested }))
        {
            return "guildWar";
        }

        var gameContext = player.GameContext;
        var definition = gameContext.Configuration.MiniGameDefinitions.FirstOrDefault(game => game.Entrance?.Map?.Number == TowerContext.MapNumber);
        if (definition?.Entrance is not { Map.IsActive: true } entrance || definition.MaximumPlayerCount < players.Count)
        {
            return "closed";
        }

        var floor = int.MaxValue;
        foreach (var member in players)
        {
            var (best, _) = await TowerProgress.GetBestAsync(member.SelectedCharacter!.Id, party).ConfigureAwait(false);
            floor = Math.Min(floor, best + 1);
        }

        player.OpenedNpc = null;
        if (!await player.PlayerState.TryAdvanceToAsync(PlayerState.EnteredWorld).ConfigureAwait(false))
        {
            return "failed";
        }

        var initializer = new MapInitializer(gameContext.Configuration, gameContext.LoggerFactory.CreateLogger<MapInitializer>(), gameContext.DropGenerator, null)
        {
            PlugInManager = gameContext.PlugInManager,
            PathFinderPool = gameContext.PathFinderPool,
        };
        var tower = new TowerContext(definition, players, floor, rules, initializer, party);
        var entered = new List<Player>();
        foreach (var member in players)
        {
            if (await tower.TryEnterAsync(member).ConfigureAwait(false) == PlayerActions.MiniGames.EnterResult.Success)
            {
                entered.Add(member);
            }
        }

        if (!entered.Contains(player))
        {
            await tower.DisposeAsync().ConfigureAwait(false);
            return "failed";
        }

        foreach (var member in entered)
        {
            if (member.ShopStorage?.StoreOpen ?? false)
            {
                await new CloseStoreAction().CloseStoreAsync(member).ConfigureAwait(false);
            }

            await member.RemoveSummonAsync().ConfigureAwait(false);
            await member.WarpToAsync(entrance).ConfigureAwait(false);
        }

        tower.Start();
        return null;
    }

    private static Entrance GetEntrance(Player player, Character character, int best, bool paid)
    {
        var floor = best + 1;
        var boss = TowerMonsters.IsBoss(rules, floor);
        var items = TowerReward.GetFixedItems(rules, floor, player.GameContext.Configuration, character.CharacterClass!).ToList();
        var wcoin = items.Count > 0 ? 0 : boss ? rules.GetTier(floor).BossWCoinPerFloor * floor : rules.FloorWCoin;
        return new Entrance(best, floor, TowerMonsters.GetLevel(rules, floor), boss, boss ? 1 : rules.MonsterCount, rules.FloorSeconds, wcoin, paid && wcoin > 0, items);
    }

    /// <summary>The window of the Tower Keeper for one tower; the solo one carries the party one.</summary>
    private sealed record Entrance(int Best, int Floor, int Level, bool Boss, int Monsters, int Seconds, int Wcoin, bool Paid, IReadOnlyList<TowerRewardItem> Items)
    {
        public bool Inside => false;

        public Entrance? Party { get; init; }
    }
}
