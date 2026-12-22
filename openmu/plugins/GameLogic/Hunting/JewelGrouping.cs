// <copyright file="JewelGrouping.cs" company="MUnique">
// Licensed under the MIT License. See LICENSE file in the project root for full license information.
// </copyright>

namespace MUnique.OpenMU.GameLogic.Hunting;

using Microsoft.Extensions.Logging;
using MUnique.OpenMU.DataModel;
using MUnique.OpenMU.DataModel.Configuration;
using MUnique.OpenMU.DataModel.Configuration.Items;
using MUnique.OpenMU.DataModel.Entities;
using MUnique.OpenMU.GameLogic.Views.Inventory;
using MUnique.OpenMU.GameLogic.Views.Vault;

/// <summary>
/// MekkaMU: the Group button (owner, 22 December 2026), at Lahap for the bag and in the vault for the vault. Every jewel
/// the storage holds, packs and loose ones, goes into the fewest packs: a pack of 10 and one of 20 make one of 30, and
/// so on up to 50. Loose jewels go in by tens, at Lahap's fee for them; packs which only join cost nothing. The
/// Talisman of Luck and the Talisman of Chaos Assembly join into stacks of 10, for free (owner, 22 December 2026).
/// </summary>
internal static class JewelGrouping
{
    /// <summary>The biggest pack, in jewels: level 4.</summary>
    public const int BiggestPack = 50;

    /// <summary>The talismans which join into stacks: Talisman of Luck and Talisman of Chaos Assembly (group 14).</summary>
    private static readonly short[] Talismans = [53, 96];

    /// <summary>Lahap's fee for a loose jewel packed (ItemStackAction: 500 000 a ten).</summary>
    public const int FeePerLooseJewel = 50_000;

    /// <summary>Groups the jewels of the bag (with Lahap open) or of the open vault.</summary>
    /// <returns>Why it was refused (null when it went through), the packs made and the zen paid.</returns>
    public static async ValueTask<object> GroupAsync(Player player, string? where)
    {
        var vault = where == "vault";
        IStorage? storage = vault ? player.Vault : player.Inventory;
        var npc = player.OpenedNpc?.Definition.NpcWindow;
        // The bag groups at Lahap or from the inventory's own button with no dialog open (owner, 22 December 2026).
        var bagFromInventory = !vault && player.PlayerState.CurrentState == PlayerState.EnteredWorld;
        if (storage is null || (!bagFromInventory && (player.PlayerState.CurrentState != PlayerState.NpcDialogOpened
            || npc != (vault ? NpcWindow.VaultStorage : NpcWindow.Lahap))))
        {
            return new { refusal = "closed" };
        }

        var plans = new List<(JewelMix Mix, List<Item> Taken, List<int> Packs, int Loose)>();
        foreach (var mix in player.GameContext.Configuration.JewelMixes)
        {
            var items = storage.Items.Where(item => vault || IsBagSlot(item.ItemSlot)).ToList();
            var packs = items.Where(item => IsSame(item.Definition, mix.MixedJewel)).ToList();
            var loose = items.Where(item => IsSame(item.Definition, mix.SingleJewel)).ToList();
            var looseUsed = loose.Count / 10 * 10;
            var jewels = packs.Sum(pack => (pack.Level + 1) * 10) + looseUsed;
            var sizes = new List<int>();
            for (var left = jewels; left > 0; left -= Math.Min(left, BiggestPack))
            {
                sizes.Add(Math.Min(left, BiggestPack));
            }

            // Already grouped: nothing joins and no ten of loose ones waits.
            if (looseUsed == 0 && sizes.Count >= packs.Count)
            {
                continue;
            }

            plans.Add((mix, [.. packs, .. loose.Take(looseUsed)], sizes, looseUsed));
        }

        var talismanPlans = new List<(ItemDefinition Definition, List<Item> Taken, List<int> Stacks)>();
        foreach (var number in Talismans)
        {
            var items = storage.Items.Where(item => (vault || IsBagSlot(item.ItemSlot)) && item.Definition is { Group: 14 } definition && definition.Number == number).ToList();
            if (items.Count < 2 || items[0].Definition is not { } definition || definition.Durability < 2)
            {
                continue;
            }

            var pieces = items.Sum(item => Math.Max(1, (int)item.Durability));
            var stacks = new List<int>();
            for (var left = pieces; left > 0; left -= Math.Min(left, definition.Durability))
            {
                stacks.Add(Math.Min(left, definition.Durability));
            }

            if (stacks.Count < items.Count)
            {
                talismanPlans.Add((definition, items, stacks));
            }
        }

        if (plans.Count == 0 && talismanPlans.Count == 0)
        {
            return new { refusal = "nothing" };
        }

        var fee = plans.Sum(plan => plan.Loose) * FeePerLooseJewel;
        if (!player.TryRemoveMoney(fee))
        {
            return new { refusal = "money" };
        }

        var made = 0;
        foreach (var (mix, taken, packs, _) in plans)
        {
            foreach (var item in taken)
            {
                var slot = item.ItemSlot;
                await storage.RemoveItemAsync(item).ConfigureAwait(false);
                await player.PersistenceContext.DeleteAsync(item).ConfigureAwait(false);
                if (!vault)
                {
                    await player.InvokeViewPlugInAsync<IItemRemovedPlugIn>(p => p.RemoveItemAsync(slot)).ConfigureAwait(false);
                }
            }

            // The packs never need more room than the jewels they replace, one square each.
            foreach (var size in packs)
            {
                var pack = player.PersistenceContext.CreateNew<Item>();
                pack.Definition = mix.MixedJewel;
                pack.Level = (byte)((size / 10) - 1);
                pack.Durability = 1;
                if (!await storage.AddItemAsync(pack).ConfigureAwait(false))
                {
                    player.Logger.LogError("Grouped jewels found no room in the {where}: {character}", where, player.SelectedCharacter?.Name);
                    continue;
                }

                made++;
                if (!vault)
                {
                    await player.InvokeViewPlugInAsync<IItemAppearPlugIn>(p => p.ItemAppearAsync(pack)).ConfigureAwait(false);
                }
            }
        }

        foreach (var (definition, taken, stacks) in talismanPlans)
        {
            foreach (var item in taken)
            {
                var slot = item.ItemSlot;
                await storage.RemoveItemAsync(item).ConfigureAwait(false);
                await player.PersistenceContext.DeleteAsync(item).ConfigureAwait(false);
                if (!vault)
                {
                    await player.InvokeViewPlugInAsync<IItemRemovedPlugIn>(p => p.RemoveItemAsync(slot)).ConfigureAwait(false);
                }
            }

            // Fewer stacks than the talismans they replace, one square each.
            foreach (var size in stacks)
            {
                var stack = player.PersistenceContext.CreateNew<Item>();
                stack.Definition = definition;
                stack.Durability = size;
                if (!await storage.AddItemAsync(stack).ConfigureAwait(false))
                {
                    player.Logger.LogError("Grouped talismans found no room in the {where}: {character}", where, player.SelectedCharacter?.Name);
                    continue;
                }

                made++;
                if (!vault)
                {
                    await player.InvokeViewPlugInAsync<IItemAppearPlugIn>(p => p.ItemAppearAsync(stack)).ConfigureAwait(false);
                }
            }
        }

        await player.InvokeViewPlugInAsync<IUpdateMoneyPlugIn>(p => p.UpdateMoneyAsync()).ConfigureAwait(false);
        if (vault)
        {
            await player.InvokeViewPlugInAsync<IShowVaultPlugIn>(p => p.ShowVaultAsync()).ConfigureAwait(false);
        }

        return new { refusal = (string?)null, packs = made, fee };
    }

    /// <summary>The bag's squares: past the equipment and before the personal store, whose items are on sale.</summary>
    private static bool IsBagSlot(byte slot) => slot >= InventoryConstants.EquippableSlotsCount && slot < InventoryConstants.FirstStoreItemSlotIndex;

    /// <summary>Same definition, by group and number: a definition of another context can be another instance.</summary>
    private static bool IsSame(ItemDefinition? definition, ItemDefinition? wanted)
        => definition is not null && wanted is not null
           && (ReferenceEquals(definition, wanted) || (definition.Group == wanted.Group && definition.Number == wanted.Number));
}
