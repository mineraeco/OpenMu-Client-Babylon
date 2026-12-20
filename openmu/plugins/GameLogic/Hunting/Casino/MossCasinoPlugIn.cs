// <copyright file="MossCasinoPlugIn.cs" company="MUnique">
// Licensed under the MIT License. See LICENSE file in the project root for full license information.
// </copyright>

namespace MUnique.OpenMU.GameLogic.Hunting.Casino;

using System.Runtime.CompilerServices;
using System.Runtime.InteropServices;
using System.Text.Json;
using MUnique.OpenMU.DataModel;
using MUnique.OpenMU.DataModel.Configuration;
using MUnique.OpenMU.DataModel.Configuration.Items;
using MUnique.OpenMU.DataModel.Entities;
using MUnique.OpenMU.GameLogic.Attributes;
using MUnique.OpenMU.GameLogic.CashShop;
using MUnique.OpenMU.GameLogic.NPC;
using MUnique.OpenMU.GameLogic.PlugIns;
using MUnique.OpenMU.GameLogic.Views.Inventory;
using MUnique.OpenMU.GameLogic.Views.Modules;
using MUnique.OpenMU.PlugIns;
using Microsoft.Extensions.Logging;

/// <summary>
/// Moss the Merchant runs a casino: each spin costs WCoin and gives one prize of the table, an item straight into the
/// inventory or WCoin for the account.
/// </summary>
[PlugIn]
[Guid("3f8c2a71-9d4e-4b1a-8e65-0c7d2b9a4f13")]
[Display(Name = "MekkaMU Moss casino", Description = "Moss the Merchant sells spins for WCoin; each spin gives one prize of the table.")]
public sealed class MossCasinoPlugIn : IPlayerTalkToNpcPlugIn, ISupportCustomConfiguration<MossCasinoSettings>, ISupportDefaultCustomConfiguration
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);

    // One spin at a time per player: the balance is checked before the coins are taken.
    private static readonly ConditionalWeakTable<Player, SemaphoreSlim> Spinning = new();

    // The window and the spins read the rules of the plugin, which only the plugin manager creates.
    private static MossCasinoSettings rules = new();

    public MossCasinoSettings? Configuration
    {
        get => rules;
        set => rules = value ?? new MossCasinoSettings();
    }

    public object CreateDefaultConfig() => new MossCasinoSettings();

    public async ValueTask PlayerTalksToNpcAsync(Player player, NonPlayerCharacter npc, NpcTalkEventArgs eventArgs)
    {
        if (npc.Definition.Number != rules.NpcNumber || player.Account is not { } account)
        {
            return;
        }

        eventArgs.HasBeenHandled = true;
        eventArgs.LeavesDialogOpen = true;
        var total = Math.Max(1, rules.Prizes.Sum(prize => Math.Max(0, prize.Weight)));
        var table = rules.Prizes.Where(prize => prize.Weight > 0).Select(prize => new
        {
            kind = prize.Kind.ToString(),
            group = prize.Group,
            number = prize.Number,
            level = prize.Level,
            amount = prize.Amount,
            chance = prize.Weight * 100.0 / total,
        });
        var payload = JsonSerializer.SerializeToUtf8Bytes(new { casino = new { cost = rules.Cost, wcoin = account.WCoinC, prizes = table } }, Json);
        await player.InvokeViewPlugInAsync<IModulePacketViewPlugIn>(view => view.SendModulePacketAsync("hero", payload)).ConfigureAwait(false);
    }

    /// <summary>One spin: takes the cost, rolls a prize and hands it over.</summary>
    /// <returns>The prize and the balance after it, or why the spin was refused.</returns>
    internal static async ValueTask<object> SpinAsync(Player player)
    {
        var settings = rules;
        if (player.OpenedNpc is not { } moss || moss.Definition.Number != settings.NpcNumber
            || player.SelectedCharacter is not { } character || player.Account is not { } account || player.Inventory is not { } inventory)
        {
            return new { refusal = "npc" };
        }

        var gate = Spinning.GetValue(player, _ => new SemaphoreSlim(1, 1));
        if (!await gate.WaitAsync(0).ConfigureAwait(false))
        {
            return new { refusal = "busy" };
        }

        try
        {
            if (account.WCoinC < settings.Cost)
            {
                return new { refusal = "wcoin", wcoin = account.WCoinC };
            }

            var prize = Roll(settings, Random.Shared.Next(Math.Max(1, settings.Prizes.Sum(p => Math.Max(0, p.Weight)))));
            Item? item = null;
            if (prize.Kind != MossCasinoPrizeKind.WCoin)
            {
                if (CreateItem(settings, prize, player.GameContext.Configuration) is not { } temporary)
                {
                    return new { refusal = "failed" };
                }

                if (inventory.CheckInvSpace(temporary) is not { } slot)
                {
                    return new { refusal = "inventory" };
                }

                item = temporary.MakePersistent(player.PersistenceContext);
                if (!await inventory.AddItemAsync(slot, item).ConfigureAwait(false))
                {
                    player.PersistenceContext.Detach(item);
                    return new { refusal = "inventory" };
                }
            }

            var wcoin = prize.Kind == MossCasinoPrizeKind.WCoin ? prize.Amount : 0;
            var label = item?.Definition is { } definition ? $"{definition.Group}/{definition.Number}+{item.Level}" : $"{wcoin} WCoin";
            bool charged;
            try
            {
                charged = await MossCasinoRecords.SpinAsync(character.Id, settings.Cost, wcoin, label).ConfigureAwait(false);
            }
            catch (Exception ex)
            {
                player.Logger.LogError(ex, "Moss casino: the spin of {character} could not be saved.", character.Name);
                charged = false;
            }

            if (!charged)
            {
                if (item is not null)
                {
                    await inventory.RemoveItemAsync(item).ConfigureAwait(false);
                    player.PersistenceContext.Detach(item);
                }

                return new { refusal = "failed" };
            }

            await player.ApplyPendingCashShopCoinGrantsAsync().ConfigureAwait(false);
            if (item is not null)
            {
                await player.InvokeViewPlugInAsync<IItemAppearPlugIn>(p => p.ItemAppearAsync(item)).ConfigureAwait(false);
            }

            player.Logger.LogInformation("Moss casino: {character} won {prize}.", character.Name, label);
            return new
            {
                refusal = (string?)null,
                wcoin = account.WCoinC,
                prize = new
                {
                    kind = prize.Kind.ToString(),
                    group = item?.Definition?.Group ?? 0,
                    number = item?.Definition?.Number ?? 0,
                    level = item?.Level ?? 0,
                    excellent = item?.ItemOptions.Count(link => link.ItemOption?.OptionType == ItemOptionTypes.Excellent) ?? 0,
                    amount = wcoin,
                },
            };
        }
        finally
        {
            gate.Release();
        }
    }

    /// <summary>The prize for a roll from 0 to the summed weights minus one.</summary>
    internal static MossCasinoPrize Roll(MossCasinoSettings settings, int roll)
    {
        foreach (var prize in settings.Prizes)
        {
            roll -= Math.Max(0, prize.Weight);
            if (roll < 0)
            {
                return prize;
            }
        }

        return settings.Prizes[0];
    }

    private static TemporaryItem? CreateItem(MossCasinoSettings settings, MossCasinoPrize prize, GameConfiguration configuration)
    {
        switch (prize.Kind)
        {
            case MossCasinoPrizeKind.Jewel:
                var jewel = settings.Jewels[Random.Shared.Next(settings.Jewels.Count)];
                return Fixed(configuration, jewel.Group, jewel.Number, 0);
            case MossCasinoPrizeKind.WeakExcellent:
                return Excellent(configuration, def => def.DropLevel <= settings.JunkMaximumDropLevel, 1);
            case MossCasinoPrizeKind.EndgameExcellent:
                return Excellent(configuration, def => def.Requirements.Any(req => req.Attribute == Stats.Level && req.MinimumValue == settings.EndgameRequiredLevel), 2);
            default:
                return Fixed(configuration, prize.Group, prize.Number, prize.Level);
        }
    }

    private static TemporaryItem? Fixed(GameConfiguration configuration, byte group, short number, byte level)
    {
        if (configuration.Items.FirstOrDefault(def => def.Group == group && def.Number == number) is not { } definition)
        {
            return null;
        }

        var item = new TemporaryItem { Definition = definition, Level = level };
        item.Durability = item.IsStackable() ? 1 : definition.Durability;
        return item;
    }

    /// <summary>A random Excellent weapon, armor or shield of the pool, at +0, without luck, skill or sockets.</summary>
    private static TemporaryItem? Excellent(GameConfiguration configuration, Func<ItemDefinition, bool> inPool, int options)
    {
        var pool = configuration.Items.Where(def => def.IsActive && def.Group < 12 && def.MaximumSockets == 0 && inPool(def)
            && ExcellentOptions(def).Count() >= options).ToArray();
        if (pool.Length == 0)
        {
            return null;
        }

        var item = new TemporaryItem { Definition = pool[Random.Shared.Next(pool.Length)] };
        var excellent = ExcellentOptions(item.Definition).ToArray();
        Random.Shared.Shuffle(excellent);
        foreach (var option in excellent.Take(options))
        {
            item.ItemOptions.Add(new ItemOptionLink { ItemOption = option });
        }

        item.Durability = item.GetMaximumDurabilityOfOnePiece();
        return item;
    }

    private static IEnumerable<IncreasableItemOption> ExcellentOptions(ItemDefinition definition)
        => definition.PossibleItemOptions.SelectMany(group => group.PossibleOptions).Where(option => option.OptionType == ItemOptionTypes.Excellent).Distinct();
}
