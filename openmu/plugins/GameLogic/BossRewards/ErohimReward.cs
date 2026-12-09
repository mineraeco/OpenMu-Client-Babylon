// <copyright file="ErohimReward.cs" company="MUnique">
// Licensed under the MIT License. See LICENSE file in the project root for full license information.
// </copyright>

namespace MUnique.OpenMU.GameLogic.BossRewards;

using System.Runtime.InteropServices;
using MUnique.OpenMU.PlugIns;

/// <summary>Erohim of the Land of Trials drops from the Kalima 7 Kundun pool instead of Zen.</summary>
[PlugIn]
[Guid("b4791bed-df78-4a8e-bfc9-5bbbc1e883a9")]
[Display(Name = "Erohim rewards", Description = "Season 6 boss equipment rewards, the same pool as Kalima 7 Kundun.")]
public sealed class ErohimReward : BossRewardStrategy
{
    public override short Key => 295;

    protected override bool AlwaysLuck => true;

    protected override bool IncludeSetWeapons => true;

    public override object CreateDefaultConfig() => new BossRewardSettings { ExcellentPercent = 50, LuckPercent = 100, ExcellentOptions = 1 };
}
