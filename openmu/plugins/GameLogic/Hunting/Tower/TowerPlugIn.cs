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

/// <summary>The entrance of the infinite tower: its NPC opens the window, and the window's button starts the visit.</summary>
[PlugIn]
[Guid("6d1f2c58-3f0b-4b7e-8a55-91d3c7e0b482")]
[Display(Name = "MekkaMU infinite tower", Description = "A solo tower with endless floors. The character continues at the floor where it lost, and each floor pays once.")]
public sealed class TowerPlugIn : IPlayerTalkToNpcPlugIn, ISupportCustomConfiguration<TowerSettings>, ISupportDefaultCustomConfiguration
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
        var (best, paid) = await TowerProgress.GetBestAsync(character.Id).ConfigureAwait(false);
        await SendAsync(player, GetEntrance(player, character, best, paid)).ConfigureAwait(false);
    }

    /// <summary>Sends a tower state which the client didn't ask for.</summary>
    internal static async ValueTask SendAsync(Player player, object status)
    {
        var payload = JsonSerializer.SerializeToUtf8Bytes(new { tower = status }, Json);
        await player.InvokeViewPlugInAsync<IModulePacketViewPlugIn>(view => view.SendModulePacketAsync("hero", payload)).ConfigureAwait(false);
    }

    /// <summary>Starts a visit at the first floor which the character didn't clear yet.</summary>
    /// <returns>Null on success, or why the character can't enter.</returns>
    internal static async ValueTask<string?> EnterAsync(Player player)
    {
        if (player.OpenedNpc?.Definition.Number != NpcNumber || player.SelectedCharacter is not { } character || !player.IsAlive
            || player.CurrentMiniGame is not null)
        {
            return "failed";
        }

        if (player.Party is not null)
        {
            return "party";
        }

        if (player.GuildWarContext is { State: GuildWarState.Started or GuildWarState.Requested })
        {
            return "guildWar";
        }

        var gameContext = player.GameContext;
        var definition = gameContext.Configuration.MiniGameDefinitions.FirstOrDefault(game => game.Entrance?.Map?.Number == TowerContext.MapNumber);
        if (definition?.Entrance is not { Map.IsActive: true } entrance)
        {
            return "closed";
        }

        var (best, _) = await TowerProgress.GetBestAsync(character.Id).ConfigureAwait(false);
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
        var tower = new TowerContext(definition, player, best + 1, rules, initializer);
        if (await tower.TryEnterAsync(player).ConfigureAwait(false) != PlayerActions.MiniGames.EnterResult.Success)
        {
            await tower.DisposeAsync().ConfigureAwait(false);
            return "failed";
        }

        if (player.ShopStorage?.StoreOpen ?? false)
        {
            await new CloseStoreAction().CloseStoreAsync(player).ConfigureAwait(false);
        }

        await player.RemoveSummonAsync().ConfigureAwait(false);
        await player.WarpToAsync(entrance).ConfigureAwait(false);
        tower.Start();
        return null;
    }

    private static object GetEntrance(Player player, Character character, int best, bool paid)
    {
        var floor = best + 1;
        var boss = TowerMonsters.IsBoss(rules, floor);
        var items = TowerReward.GetFixedItems(rules, floor, player.GameContext.Configuration, character.CharacterClass!).ToList();
        var wcoin = items.Count > 0 ? 0 : boss ? rules.GetTier(floor).BossWCoinPerFloor * floor : rules.FloorWCoin;
        return new
        {
            inside = false,
            best,
            floor,
            level = TowerMonsters.GetLevel(rules, floor),
            boss,
            monsters = boss ? 1 : rules.MonsterCount,
            seconds = rules.FloorSeconds,
            wcoin,
            paid = paid && wcoin > 0,
            items,
        };
    }
}
