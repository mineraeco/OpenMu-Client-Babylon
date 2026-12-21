// <copyright file="VaultTabStorage.cs" company="MUnique">
// Licensed under the MIT License. See LICENSE file in the project root for full license information.
// </copyright>

namespace MUnique.OpenMU.GameLogic.Hunting.Vault;

using MUnique.OpenMU.DataModel;
using MUnique.OpenMU.DataModel.Entities;

/// <summary>
/// An extra tab of the vault: its items are its own, but the zen stays in the main vault, which every tab shows and
/// which the vault money packets read (`Account.Vault.Money`).
/// </summary>
/// <remarks>
/// It re-implements the money members of <see cref="IStorage"/> only; everything else is the tab's own storage.
/// </remarks>
internal sealed class VaultTabStorage : Storage, IStorage
{
    private readonly ItemStorage _main;
    private readonly int _maximumMoney;

    public VaultTabStorage(ItemStorage tab, ItemStorage main, int maximumMoney)
        : base(InventoryConstants.WarehouseSize, tab)
    {
        this._main = main;
        this._maximumMoney = maximumMoney;
    }

    /// <inheritdoc />
    bool IStorage.TryAddMoney(int value)
    {
        var money = (long)this._main.Money + value;
        if (money < 0 || money > this._maximumMoney)
        {
            return false;
        }

        this._main.Money = (int)money;
        return true;
    }

    /// <inheritdoc />
    bool IStorage.TryRemoveMoney(int value)
    {
        if (this._main.Money - value < 0)
        {
            return false;
        }

        this._main.Money -= value;
        return true;
    }
}
