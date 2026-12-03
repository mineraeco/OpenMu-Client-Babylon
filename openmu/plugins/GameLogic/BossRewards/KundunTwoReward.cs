// <copyright file="KundunTwoReward.cs" company="MUnique">
// Licensed under the MIT License. See LICENSE file in the project root for full license information.
// </copyright>

namespace MUnique.OpenMU.GameLogic.BossRewards;

using System.Runtime.InteropServices;
using MUnique.OpenMU.PlugIns;

/// <summary>Browser-local reward pool for Kalima 2 Kundun.</summary>
[PlugIn]
[Guid("670caacb-7198-4ae4-9644-1aa204d6bd42")]
[Display(Name = "Kalima 2 Kundun rewards", Description = "Season 6 boss equipment rewards.")]
public sealed class KundunTwoReward : BossRewardStrategy
{
    public override short Key => 181;

    public override ushort? MapNumber => 25;

    public override object CreateDefaultConfig() => BossRewardSettings.ForKalima(0, 4, 5, 6, 11, 40);
}
