// <copyright file="MayaLeftHandReward.cs" company="MUnique">
// Licensed under the MIT License. See LICENSE file in the project root for full license information.
// </copyright>

namespace MUnique.OpenMU.GameLogic.BossRewards;

using System.Runtime.InteropServices;
using MUnique.OpenMU.PlugIns;

/// <summary>Browser-local reward pool for MayaLeftHand.</summary>
[PlugIn]
[Guid("29fea0c0-ce06-41c9-8c09-2d6f5519c6d8")]
[Display(Name = "MayaLeftHand rewards", Description = "Season 6 boss equipment rewards.")]
public sealed class MayaLeftHandReward : BossRewardStrategy
{
    public override short Key => 362;

    public override ushort? MapNumber => 39;

    public override object CreateDefaultConfig() => new BossRewardSettings { LuckPercent = 100, AncientArmorNumbers = [] };
}
