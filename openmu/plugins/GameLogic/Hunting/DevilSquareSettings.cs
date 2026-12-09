// <copyright file="DevilSquareSettings.cs" company="MUnique">
// Licensed under the MIT License. See LICENSE file in the project root for full license information.
// </copyright>

namespace MUnique.OpenMU.GameLogic.Hunting;

/// <summary>The MekkaMU Devil Square prizes: the bosses' jewels and the WCoin of the best scores of a round.</summary>
public sealed class DevilSquareSettings
{
    /// <summary>The bosses of the last wave in the squares 1 to 7 (Gorgon, Hydra, Metal Balrog, Cursed King, Fire Golem, Shadow of Kundun, Dark Elf).</summary>
    public short[] Bosses { get; set; } = [18, 49, 67, 66, 291, 197, 440];

    /// <summary>How many jewels a boss drops, each picked at random from <see cref="Jewels"/>.</summary>
    public int BossJewelCount { get; set; } = 3;

    /// <summary>The jewels as group and number: Bless, Soul, Life, Creation, Guardian, Harmony and Chaos.</summary>
    public short[][] Jewels { get; set; } = [[14, 13], [14, 14], [14, 16], [14, 22], [14, 31], [14, 42], [12, 15]];

    /// <summary>The WCoin of the first, second and third place of a round.</summary>
    public int[] RankWCoin { get; set; } = [50, 30, 10];

    /// <summary>The score a character needs for a WCoin prize, so that standing around wins nothing.</summary>
    public int MinimumScore { get; set; } = 1;
}
