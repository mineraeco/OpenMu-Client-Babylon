// <copyright file="FenrirDeliveryPlugIn.cs" company="MUnique">
// Licensed under the MIT License. See LICENSE file in the project root for full license information.
// </copyright>

namespace MUnique.OpenMU.GameLogic.CashShop;

using System.Runtime.CompilerServices;
using System.Runtime.InteropServices;
using MUnique.OpenMU.DataModel.Configuration;
using MUnique.OpenMU.DataModel.Entities;
using MUnique.OpenMU.DataModel.Configuration.Items;
using MUnique.OpenMU.GameLogic.PlugIns;
using MUnique.OpenMU.GameLogic.Views.CashShop;
using MUnique.OpenMU.GameLogic.Views.Inventory;
using MUnique.OpenMU.PlugIns;

/// <summary>
/// MekkaMU: the Horn of Fenrir of the WCoin shop comes as a black, blue or gold Fenrir (owner, 21 December 2026). The
/// product's item level picks it: 1 black (more damage), 2 blue (less damage taken), 3 gold; 0 is the red one. The
/// horn itself is level 0, at full life, and lasts the product's time.
/// </summary>
[PlugIn]
[Display(Name = "MekkaMU Fenrir of the WCoin shop", Description = "Delivers the Horn of Fenrir of the cash shop as a black, blue or gold Fenrir, chosen by the product's item level.")]
[Guid("8d2f5c71-4a3e-4b9c-9f16-2e7a1c5d0b84")]
public sealed class FenrirDeliveryPlugIn : ICashShopProductDeliveryPlugIn
{
    // One instance serves every player: the horn waits here until its delivery is saved.
    private static readonly ConditionalWeakTable<Player, Item> Added = new();

    /// <inheritdoc />
    public ItemIdentifier Key { get; } = new(37, 13);

    /// <inheritdoc />
    public bool CanDeliver(CashShopProduct product) => product.ItemLevel <= 3;

    /// <inheritdoc />
    public async ValueTask<CashShopUseResult> DeliverAsync(Player player, CashShopProduct product)
    {
        if (player.Inventory is not { } inventory || product.ItemDefinition is not { } definition)
        {
            return CashShopUseResult.CannotUse;
        }

        var item = player.PersistenceContext.CreateNew<Item>();
        item.Definition = definition;
        item.Level = 0;
        item.Durability = 255;
        // The period of a time-limited product starts now, when it's used from the storage, not when it was bought.
        item.ExpiresAt = product.Duration > TimeSpan.Zero ? DateTime.UtcNow + product.Duration : null;
        var optionType = product.ItemLevel switch
        {
            1 => ItemOptionTypes.BlackFenrir,
            2 => ItemOptionTypes.BlueFenrir,
            3 => ItemOptionTypes.GoldFenrir,
            _ => null,
        };
        if (optionType is not null)
        {
            foreach (var option in definition.PossibleItemOptions.SelectMany(o => o.PossibleOptions).Where(o => o.OptionType == optionType))
            {
                var link = player.PersistenceContext.CreateNew<ItemOptionLink>();
                link.ItemOption = option;
                item.ItemOptions.Add(link);
            }
        }

        if (!await inventory.AddItemAsync(item).ConfigureAwait(false))
        {
            await player.PersistenceContext.DeleteAsync(item).ConfigureAwait(false);
            return CashShopUseResult.InventoryFull;
        }

        Added.AddOrUpdate(player, item);
        return CashShopUseResult.Success;
    }

    /// <inheritdoc />
    public async ValueTask DeliveredAsync(Player player, CashShopProduct product)
    {
        if (Added.TryGetValue(player, out var item))
        {
            Added.Remove(player);
            await player.InvokeViewPlugInAsync<IItemAppearPlugIn>(p => p.ItemAppearAsync(item)).ConfigureAwait(false);
        }
    }
}
