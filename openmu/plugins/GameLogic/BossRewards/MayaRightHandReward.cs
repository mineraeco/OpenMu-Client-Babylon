// <copyright file="MayaRightHandReward.cs" company="MUnique">
// Licensed under the MIT License. See LICENSE file in the project root for full license information.
// </copyright>

namespace MUnique.OpenMU.GameLogic.BossRewards;

using System.Runtime.InteropServices;
using MUnique.OpenMU.PlugIns;

/// <summary>Browser-local reward pool for MayaRightHand.</summary>
[PlugIn]
[Guid("d0acb780-14b7-41c2-a99d-bb2c7b7bcdfd")]
[Display(Name = "MayaRightHand rewards", Description = "Season 6 boss equipment rewards.")]
public sealed class MayaRightHandReward : BossRewardStrategy
{
    public override short Key => 363;

    public override ushort? MapNumber => 39;

    public override object CreateDefaultConfig() => new BossRewardSettings { LuckPercent = 100, AncientArmorNumbers = [] };
}
