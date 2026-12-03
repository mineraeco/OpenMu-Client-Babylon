// <copyright file="HuntingDropSettings.cs" company="MUnique">
// Licensed under the MIT License. See LICENSE file in the project root for full license information.
// </copyright>

namespace MUnique.OpenMU.GameLogic.Hunting;

/// <summary>Probabilities are per kill, independent of normal monster loot and player bonuses.</summary>
public sealed class HuntingDropSettings
{
    public ushort[] BoxMaps { get; set; } = [0, 1, 2, 3, 4, 6, 7, 8, 10, 24, 25, 26, 27, 28, 29, 30, 33, 34, 36, 37, 38, 41, 51, 56, 57, 63];
    public double BoxChance { get; set; } = 1d / 300;
    public double SignOfLordChance { get; set; } = 0.00001;
    public int FlameMinimumLevel { get; set; } = 120;
    public double FlameChance { get; set; } = 0.001;
}
