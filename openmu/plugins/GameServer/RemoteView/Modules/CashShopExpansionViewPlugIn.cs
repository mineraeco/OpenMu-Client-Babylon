// <copyright file="CashShopExpansionViewPlugIn.cs" company="MUnique">
// Licensed under the MIT License. See LICENSE file in the project root for full license information.
// </copyright>

namespace MUnique.OpenMU.GameServer.RemoteView.Modules;

using System.Runtime.InteropServices;
using MUnique.OpenMU.GameLogic;
using MUnique.OpenMU.GameLogic.Views.CashShop;
using MUnique.OpenMU.GameLogic.Views.Modules;
using MUnique.OpenMU.PlugIns;

/// <summary>Sends the character and account expansion limits to the browser shop.</summary>
[PlugIn]
[Display(Name = "Browser shop expansions", Description = "Shows remaining inventory and vault purchases.")]
[Guid("11886381-031a-4672-baa6-404388832ad7")]
public sealed class CashShopExpansionViewPlugIn(RemotePlayer player) : ICashShopExpansionViewPlugIn
{
    /// <inheritdoc />
    public ValueTask ShowExpansionsAsync(int inventoryExtensions, int maximumExtensions, bool vaultExtended, bool vaultCertificateStored)
    {
        byte[] limits = [checked((byte)inventoryExtensions), checked((byte)maximumExtensions), Convert.ToByte(vaultExtended), Convert.ToByte(vaultCertificateStored)];
        return player.InvokeViewPlugInAsync<IModulePacketViewPlugIn>(view => view.SendModulePacketAsync("item_shop", limits));
    }
}
