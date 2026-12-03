// <copyright file="KundunFiveReward.cs" company="MUnique">
// Licensed under the MIT License. See LICENSE file in the project root for full license information.
// </copyright>

namespace MUnique.OpenMU.GameLogic.BossRewards;

using System.Runtime.InteropServices;
using MUnique.OpenMU.PlugIns;

/// <summary>Browser-local reward pool for Kalima 5 Kundun.</summary>
[PlugIn]
[Guid("65b813e3-2893-45b5-876d-26cd090405ad")]
[Display(Name = "Kalima 5 Kundun rewards", Description = "Season 6 boss equipment rewards.")]
public sealed class KundunFiveReward : BossRewardStrategy
{
    public override short Key => 267;

    public override ushort? MapNumber => 28;

    public override object CreateDefaultConfig() => BossRewardSettings.ForKalima(6, 9, 14, 26, 35, 44, 59);
}
