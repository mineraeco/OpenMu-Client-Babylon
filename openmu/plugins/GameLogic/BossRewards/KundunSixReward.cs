// <copyright file="KundunSixReward.cs" company="MUnique">
// Licensed under the MIT License. See LICENSE file in the project root for full license information.
// </copyright>

namespace MUnique.OpenMU.GameLogic.BossRewards;

using System.Runtime.InteropServices;
using MUnique.OpenMU.PlugIns;

/// <summary>Browser-local reward pool for KundunSix.</summary>
[PlugIn]
[Guid("d4e41486-a16b-4eb0-83e0-00af00afdeca")]
[Display(Name = "KundunSix rewards", Description = "Season 6 boss equipment rewards.")]
public sealed class KundunSixReward : BossRewardStrategy
{
    public override short Key => 338;

    public override object CreateDefaultConfig() => new BossRewardSettings { AncientArmorNumbers = [0, 2, 4, 5, 6, 10, 11] };
}
