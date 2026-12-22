// <copyright file="TalismanStacks.cs" company="MUnique">
// Licensed under the MIT License. See LICENSE file in the project root for full license information.
// </copyright>

namespace MUnique.OpenMU.GameLogic.Hunting;

using MUnique.OpenMU.DataModel;
using MUnique.OpenMU.DataModel.Configuration;
using MUnique.OpenMU.DataModel.Configuration.Items;
using MUnique.OpenMU.DataModel.Entities;
using MUnique.OpenMU.GameLogic.Views.Inventory;

/// <summary>
/// MekkaMU: the Talisman of Luck and the Talisman of Chaos Assembly at Lahap (owner, 22 December 2026). Like the jewels,
/// 10 loose talismans make a stack of 10 and a stack goes back to loose talismans, for free; nothing else is a stack.
/// </summary>
internal static class TalismanStacks
{
    /// <summary>A stack: 10 talismans, the most the Chaos Machine takes of the Talisman of Luck.</summary>
    public const int StackSize = 10;

    /// <summary>The talismans which stack, group 14: Talisman of Luck and Talisman of Chaos Assembly.</summary>
    public static readonly short[] Numbers = [53, 96];

    /// <summary>Whether the item is the talisman with this number.</summary>
    public static bool IsTalisman(Item item, short number) => item.Definition is { Group: 14 } definition && definition.Number == number;

    /// <summary>The pieces of the talismans again as stacks of 10 and loose ones, or null when they are so already.</summary>
    public static List<int>? Regroup(IReadOnlyCollection<Item> items)
    {
        var pieces = items.Sum(item => Math.Max(1, (int)item.Durability));
        var stacks = Enumerable.Repeat(StackSize, pieces / StackSize).Concat(Enumerable.Repeat(1, pieces % StackSize)).ToList();
        var now = items.Select(item => Math.Max(1, (int)item.Durability)).Order();
        return now.SequenceEqual(stacks.Order()) ? null : stacks;
    }

    /// <summary>Lahap's buttons: <c>combine</c> 10 loose talismans of <paramref name="number"/>, or <c>undo</c> the stack in <paramref name="number"/>'s slot.</summary>
    /// <returns>Why it was refused (null when it went through).</returns>
    public static async ValueTask<object> ChangeAsync(Player player, string? kind, int number)
    {
        if (player.Inventory is not { } bag || player.PlayerState.CurrentState != PlayerState.NpcDialogOpened
            || player.OpenedNpc?.Definition.NpcWindow != NpcWindow.Lahap)
        {
            return new { refusal = "closed" };
        }

        if (kind == "combine")
        {
            var loose = bag.Items.Where(item => JewelGrouping.IsBagSlot(item.ItemSlot) && IsTalisman(item, (short)number) && item.Durability <= 1)
                .Take(StackSize).ToList();
            if (loose.Count < StackSize || loose[0].Definition is not { } definition)
            {
                return new { refusal = "lacking" };
            }

            foreach (var item in loose)
            {
                await RemoveAsync(player, bag, item).ConfigureAwait(false);
            }

            await AddAsync(player, bag, definition, StackSize).ConfigureAwait(false);
            return new { refusal = (string?)null };
        }

        if (kind == "undo")
        {
            if (bag.GetItem((byte)number) is not { Definition: { } definition } stack || !Numbers.Any(n => IsTalisman(stack, n)) || stack.Durability <= 1)
            {
                return new { refusal = "lacking" };
            }

            var pieces = (int)stack.Durability;
            if (bag.FreeSlots.Count(JewelGrouping.IsBagSlot) < pieces - 1)
            {
                return new { refusal = "inventory" };
            }

            await RemoveAsync(player, bag, stack).ConfigureAwait(false);
            for (var piece = 0; piece < pieces; piece++)
            {
                await AddAsync(player, bag, definition, 1).ConfigureAwait(false);
            }

            return new { refusal = (string?)null };
        }

        return new { refusal = "lacking" };
    }

    private static async ValueTask RemoveAsync(Player player, IStorage bag, Item item)
    {
        var slot = item.ItemSlot;
        await bag.RemoveItemAsync(item).ConfigureAwait(false);
        await player.PersistenceContext.DeleteAsync(item).ConfigureAwait(false);
        await player.InvokeViewPlugInAsync<IItemRemovedPlugIn>(p => p.RemoveItemAsync(slot)).ConfigureAwait(false);
    }

    private static async ValueTask AddAsync(Player player, IStorage bag, ItemDefinition definition, int pieces)
    {
        var item = player.PersistenceContext.CreateNew<Item>();
        item.Definition = definition;
        item.Durability = pieces;
        if (await bag.AddItemAsync(item).ConfigureAwait(false))
        {
            await player.InvokeViewPlugInAsync<IItemAppearPlugIn>(p => p.ItemAppearAsync(item)).ConfigureAwait(false);
        }
    }
}
