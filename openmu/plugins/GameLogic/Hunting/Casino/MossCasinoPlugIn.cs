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
        var characterClass = player.SelectedCharacter?.CharacterClass;
        var configuration = player.GameContext.Configuration;
        var table = rules.Prizes.Where(prize => prize.Weight > 0).Select(prize =>
        {
            // The wheel shows an Excellent item which the character's class can wear.
            var sample = Pool(rules, prize.Kind, configuration, characterClass) is { Length: > 0 } pool ? pool[Random.Shared.Next(pool.Length)] : null;
            return new
            {
                kind = prize.Kind.ToString(),
                group = sample?.Group ?? prize.Group,
                number = sample?.Number ?? prize.Number,
                level = prize.Level,
                amount = prize.Amount,
                chance = prize.Weight * 100.0 / total,
            };
        });
        var payload = JsonSerializer.SerializeToUtf8Bytes(new { casino = new { cost = rules.Cost, wcoin = account.WCoinC, characterClass = characterClass?.Number, prizes = table } }, Json);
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

        var released = false;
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
                if (CreateItem(settings, prize, player.GameContext.Configuration, character.CharacterClass) is not { } temporary)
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

            player.Logger.LogInformation("Moss casino: {character} won {prize}.", character.Name, label);

            // The prize shows once the wheel of the client stopped on it; until then the next spin waits.
            released = true;
            _ = RevealAsync(player, item, gate, settings.RevealMilliseconds);
            return new
            {
                refusal = (string?)null,
                wcoin = account.WCoinC - settings.Cost + wcoin,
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
            if (!released)
            {
                gate.Release();
            }
        }
    }

    /// <summary>Shows the coins and the item of a spin after the wheel's time, then lets the next spin in.</summary>
    private static async Task RevealAsync(Player player, Item? item, SemaphoreSlim gate, int delay)
    {
        try
        {
            await Task.Delay(Math.Max(0, delay)).ConfigureAwait(false);
            await player.ApplyPendingCashShopCoinGrantsAsync().ConfigureAwait(false);
            if (item is not null && player.Inventory?.Items.Contains(item) == true)
            {
                await player.InvokeViewPlugInAsync<IItemAppearPlugIn>(p => p.ItemAppearAsync(item)).ConfigureAwait(false);
            }
        }
        catch (Exception ex)
        {
            player.Logger.LogError(ex, "Moss casino: the prize could not be shown.");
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

    private static TemporaryItem? CreateItem(MossCasinoSettings settings, MossCasinoPrize prize, GameConfiguration configuration, CharacterClass? characterClass)
    {
        switch (prize.Kind)
        {
            case MossCasinoPrizeKind.Jewel:
                var jewel = settings.Jewels[Random.Shared.Next(settings.Jewels.Count)];
                return Fixed(configuration, jewel.Group, jewel.Number, 0);
            case MossCasinoPrizeKind.WeakExcellent:
            case MossCasinoPrizeKind.EndgameExcellent:
                return Pool(settings, prize.Kind, configuration, characterClass) is { Length: > 0 } pool
                    ? Excellent(pool[Random.Shared.Next(pool.Length)], ExcellentOptionCount(prize.Kind))
                    : null;
            default:
                return Fixed(configuration, prize.Group, prize.Number, prize.Level);
        }
    }

    private static int ExcellentOptionCount(MossCasinoPrizeKind kind) => kind == MossCasinoPrizeKind.EndgameExcellent ? 2 : 1;

    /// <summary>
    /// The weapons, armor and shields an Excellent prize comes from: only those the character's class can wear (owner,
    /// 20 December 2026: a wheel for each class). Null for the other prizes.
    /// </summary>
    private static ItemDefinition[]? Pool(MossCasinoSettings settings, MossCasinoPrizeKind kind, GameConfiguration configuration, CharacterClass? characterClass)
    {
        Func<ItemDefinition, bool>? inPool = kind switch
        {
            MossCasinoPrizeKind.WeakExcellent => def => def.DropLevel <= settings.JunkMaximumDropLevel,
            MossCasinoPrizeKind.EndgameExcellent => def => def.Requirements.Any(req => req.Attribute == Stats.Level && req.MinimumValue == settings.EndgameRequiredLevel),
            _ => null,
        };
        if (inPool is null)
        {
            return null;
        }

        var options = ExcellentOptionCount(kind);
        return configuration.Items.Where(def => def.IsActive && def.Group < 12 && def.MaximumSockets == 0 && inPool(def)
            && (characterClass is null || def.QualifiedCharacters.Contains(characterClass))
            && ExcellentOptions(def).Count() >= options).ToArray();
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

    /// <summary>An Excellent weapon, armor or shield at +0, without luck, skill or sockets.</summary>
    private static TemporaryItem Excellent(ItemDefinition definition, int options)
    {
        var item = new TemporaryItem { Definition = definition };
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
