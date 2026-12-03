// <copyright file="KundunOneReward.cs" company="MUnique">
// Licensed under the MIT License. See LICENSE file in the project root for full license information.
// </copyright>

namespace MUnique.OpenMU.GameLogic.BossRewards;

using System.Runtime.InteropServices;
using MUnique.OpenMU.PlugIns;

/// <summary>Browser-local reward pool for Kalima 1 Kundun.</summary>
[PlugIn]
[Guid("14036903-dccb-4aab-83f6-ac678b06d868")]
[Display(Name = "Kalima 1 Kundun rewards", Description = "Season 6 boss equipment rewards.")]
public sealed class KundunOneReward : BossRewardStrategy
{
    public override short Key => 161;

    public override ushort? MapNumber => 24;

    public override object CreateDefaultConfig() => BossRewardSettings.ForKalima(2, 5, 10, 39);
}
