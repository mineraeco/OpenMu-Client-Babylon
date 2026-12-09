// <copyright file="KatoReward.cs" company="MUnique">
// Licensed under the MIT License. See LICENSE file in the project root for full license information.
// </copyright>

namespace MUnique.OpenMU.GameLogic.BossRewards;

using System.Runtime.InteropServices;
using MUnique.OpenMU.DataModel.Configuration;
using MUnique.OpenMU.DataModel.Entities;
using MUnique.OpenMU.PlugIns;

/// <summary>
/// Kato (Dual Berserker), the last boss of the Imperial Guardian on wednesday and saturday, drops the same
/// Excellent socket item as Selupan, on top of its normal drops.
/// </summary>
[PlugIn]
[Guid("3f0c2b9e-6d41-4a7a-9e58-1c7d2a4b8e63")]
[Display(Name = "Kato rewards", Description = "Imperial Guardian Kato drops a Selupan socket item besides its normal drops.")]
public sealed class KatoReward : BossRewardStrategy
{
    private readonly SelupanReward _selupan = new();

    public override short Key => 510;

    public override bool KeepsNormalDrops => true;

    public override object CreateDefaultConfig() => this._selupan.CreateDefaultConfig();

    public override Item? CreateReward(GameConfiguration configuration)
    {
        this._selupan.Configuration = this.Configuration;
        return this._selupan.CreateReward(configuration);
    }
}
