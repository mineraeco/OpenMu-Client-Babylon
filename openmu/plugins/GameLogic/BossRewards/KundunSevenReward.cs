// <copyright file="KundunSevenReward.cs" company="MUnique">
// Licensed under the MIT License. See LICENSE file in the project root for full license information.
// </copyright>

namespace MUnique.OpenMU.GameLogic.BossRewards;

using System.Runtime.InteropServices;
using MUnique.OpenMU.PlugIns;

/// <summary>Browser-local reward pool for KundunSeven.</summary>
[PlugIn]
[Guid("48008f98-f685-4e3a-b32e-ac3775fbe4ab")]
[Display(Name = "KundunSeven rewards", Description = "Season 6 boss equipment rewards.")]
public sealed class KundunSevenReward : BossRewardStrategy
{
    public override short Key => 275;

    protected override bool AlwaysLuck => true;

    protected override bool IncludeSetWeapons => true;

    public override object CreateDefaultConfig() => new BossRewardSettings { ExcellentPercent = 50, LuckPercent = 100, ExcellentOptions = 1 };
}
