// <copyright file="NightmareReward.cs" company="MUnique">
// Licensed under the MIT License. See LICENSE file in the project root for full license information.
// </copyright>

namespace MUnique.OpenMU.GameLogic.BossRewards;

using System.Runtime.InteropServices;
using MUnique.OpenMU.PlugIns;

/// <summary>Browser-local reward pool for Nightmare.</summary>
[PlugIn]
[Guid("05cdbda5-1092-42dc-a219-15beda02208b")]
[Display(Name = "Nightmare rewards", Description = "Season 6 boss equipment rewards.")]
public sealed class NightmareReward : BossRewardStrategy
{
    public override short Key => 361;

    public override ushort? MapNumber => 39;

    public override object CreateDefaultConfig() => new BossRewardSettings { LuckPercent = 100, AdditionalOptionLevel = 3 };
}
