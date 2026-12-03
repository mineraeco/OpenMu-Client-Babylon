// <copyright file="KundunThreeReward.cs" company="MUnique">
// Licensed under the MIT License. See LICENSE file in the project root for full license information.
// </copyright>

namespace MUnique.OpenMU.GameLogic.BossRewards;

using System.Runtime.InteropServices;
using MUnique.OpenMU.PlugIns;

/// <summary>Browser-local reward pool for Kalima 3 Kundun.</summary>
[PlugIn]
[Guid("99ac63fe-8f7b-41f2-9f0c-9cef73786cbb")]
[Display(Name = "Kalima 3 Kundun rewards", Description = "Season 6 boss equipment rewards.")]
public sealed class KundunThreeReward : BossRewardStrategy
{
    public override short Key => 189;

    public override ushort? MapNumber => 26;

    public override object CreateDefaultConfig() => BossRewardSettings.ForKalima(0, 6, 7, 8, 12, 41);
}
