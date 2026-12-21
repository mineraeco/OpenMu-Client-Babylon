// <copyright file="DyeDeliveryPlugIn.cs" company="MUnique">
// Licensed under the MIT License. See LICENSE file in the project root for full license information.
// </copyright>

namespace MUnique.OpenMU.GameLogic.Hunting.Dyes;

using System.Runtime.InteropServices;
using MUnique.OpenMU.DataModel.Configuration;
using MUnique.OpenMU.GameLogic.PlugIns;
using MUnique.OpenMU.GameLogic.Views.CashShop;
using MUnique.OpenMU.Persistence;
using MUnique.OpenMU.PlugIns;

/// <summary>
/// MekkaMU: the Dye of the WCoin shop (14/250) gives the account its colour for good, which the product's item level
/// names (1 red to 7 white). No item goes to the inventory; an account which has the colour keeps it in the storage.
/// </summary>
[PlugIn]
[Display(Name = "MekkaMU dyes of the WCoin shop", Description = "Delivers a Dye of the cash shop as a colour for the wings and capes of the account.")]
[Guid("3c9e7a15-6b2d-4f80-a1e4-9d5b0c7f2e63")]
public sealed class DyeDeliveryPlugIn : ICashShopProductDeliveryPlugIn
{
    /// <inheritdoc />
    public ItemIdentifier Key { get; } = new(250, 14);

    /// <inheritdoc />
    public bool CanDeliver(CashShopProduct product) => product.Duration == TimeSpan.Zero && product.ItemLevel is >= 1 and <= DyeBoard.Colours;

    /// <inheritdoc />
    public async ValueTask<CashShopUseResult> DeliverAsync(Player player, CashShopProduct product)
    {
        if (player.Account is not { } account)
        {
            return CashShopUseResult.CannotUse;
        }

        return await DyeBoard.UnlockAsync(account.GetId(), product.ItemLevel).ConfigureAwait(false)
            ? CashShopUseResult.Success
            : CashShopUseResult.CannotUse;
    }
}
