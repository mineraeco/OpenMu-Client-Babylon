// <copyright file="VaultTabDeliveryPlugIn.cs" company="MUnique">
// Licensed under the MIT License. See LICENSE file in the project root for full license information.
// </copyright>

namespace MUnique.OpenMU.GameLogic.Hunting.Vault;

using System.Runtime.CompilerServices;
using System.Runtime.InteropServices;
using MUnique.OpenMU.DataModel.Configuration;
using MUnique.OpenMU.GameLogic.CashShop;
using MUnique.OpenMU.GameLogic.PlugIns;
using MUnique.OpenMU.GameLogic.Views.CashShop;
using MUnique.OpenMU.Persistence;
using MUnique.OpenMU.PlugIns;

/// <summary>
/// MekkaMU: the Vault Expansion Certificate of the WCoin shop (14/163) gives the account one more vault tab at the
/// purchase, up to four (owner, 21 December 2026). The purchase of a fifth is refused before the coins are taken.
/// It replaces OpenMU's own delivery, which doubled the main vault once (mekkamu-vault-tabs.sql turns that one off).
/// </summary>
[PlugIn]
[Display(Name = "MekkaMU vault tabs of the WCoin shop", Description = "Delivers a Vault Expansion Certificate as one more vault tab of the account, up to four.")]
[Guid("8b4f2c71-5e9a-4d63-b0a8-3f6e1d9c2a57")]
public sealed class VaultTabDeliveryPlugIn : IImmediateCashShopDelivery, IPlayerStateChangedPlugIn
{
    // One instance serves every player: the tab a purchase gave, until it's saved or taken back.
    private static readonly ConditionalWeakTable<Player, Given> Tabs = new();

    /// <inheritdoc />
    public ItemIdentifier Key { get; } = new(163, 14);

    /// <inheritdoc />
    public bool CanDeliver(CashShopProduct product) => product.Duration == TimeSpan.Zero;

    /// <inheritdoc />
    public async ValueTask<CashShopUseResult> DeliverAsync(Player player, CashShopProduct product)
    {
        if (player.Account is not { IsVaultExtended: false } account)
        {
            // An old extension becomes a tab at the login first.
            return CashShopUseResult.CannotUse;
        }

        var tab = await VaultTabs.AddAsync(account.GetId()).ConfigureAwait(false);
        if (tab == 0)
        {
            return CashShopUseResult.CannotUse;
        }

        Tabs.AddOrUpdate(player, new Given(account.GetId(), tab));
        return CashShopUseResult.Success;
    }

    /// <inheritdoc />
    public void RevertDelivery(Player player)
    {
        if (Tabs.TryGetValue(player, out var given))
        {
            Tabs.Remove(player);
            VaultTabs.RemoveAsync(given.Account, given.Tab).AsTask().GetAwaiter().GetResult();
        }
    }

    /// <inheritdoc />
    public ValueTask DeliveredAsync(Player player, CashShopProduct product)
    {
        Tabs.Remove(player);
        return ValueTask.CompletedTask;
    }

    /// <summary>The old extension of the account becomes a tab when one of its characters enters the game.</summary>
    public async ValueTask PlayerStateChangedAsync(Player player, State previousState, State currentState)
    {
        if (currentState == PlayerState.EnteredWorld && previousState != PlayerState.EnteredWorld && player.Account is { IsVaultExtended: true })
        {
            await VaultTabs.MigrateExtensionAsync(player).ConfigureAwait(false);
        }
    }

    private sealed record Given(Guid Account, int Tab);
}
