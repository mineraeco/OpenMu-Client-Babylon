// <copyright file="KundunFourReward.cs" company="MUnique">
// Licensed under the MIT License. See LICENSE file in the project root for full license information.
// </copyright>

namespace MUnique.OpenMU.GameLogic.BossRewards;

using System.Runtime.InteropServices;
using MUnique.OpenMU.PlugIns;

/// <summary>Browser-local reward pool for Kalima 4 Kundun.</summary>
[PlugIn]
[Guid("571d0dd2-03f7-4051-b7d3-e647b6683e98")]
[Display(Name = "Kalima 4 Kundun rewards", Description = "Season 6 boss equipment rewards.")]
public sealed class KundunFourReward : BossRewardStrategy
{
    public override short Key => 197;

    public override ushort? MapNumber => 27;

    public override object CreateDefaultConfig() => BossRewardSettings.ForKalima(3, 4, 8, 9, 13, 25, 42);
}
