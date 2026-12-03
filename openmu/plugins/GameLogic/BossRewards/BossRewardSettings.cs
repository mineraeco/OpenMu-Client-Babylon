// <copyright file="BossRewardSettings.cs" company="MUnique">
// Licensed under the MIT License. See LICENSE file in the project root for full license information.
// </copyright>

namespace MUnique.OpenMU.GameLogic.BossRewards;

/// <summary>The equipment tiers and probabilities for one boss in the browser-local world.</summary>
public sealed class BossRewardSettings
{
    public int ExcellentPercent { get; set; }

    public int LuckPercent { get; set; }

    public int ExcellentOptions { get; set; }

    public int SecondExcellentOptionPercent { get; set; }

    public int[] ExcellentArmorNumbers { get; set; } = [];

    internal static BossRewardSettings ForKalima(params int[] armorNumbers) => new()
    {
        ExcellentPercent = 100,
        LuckPercent = 10,
        ExcellentOptions = 1,
        SecondExcellentOptionPercent = 1,
        ExcellentArmorNumbers = armorNumbers,
    };

    public byte AdditionalOptionLevel { get; set; }

    public int RequiredLevel { get; set; } = 380;

    public int[] AncientArmorNumbers { get; set; } = [1, 3, 14, 15, 26, 40, 59];
}
