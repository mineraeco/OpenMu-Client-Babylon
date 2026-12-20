// <copyright file="BichoSettings.cs" company="MUnique">
// Licensed under the MIT License. See LICENSE file in the project root for full license information.
// </copyright>

namespace MUnique.OpenMU.GameLogic.Hunting.Bicho;

/// <summary>The rules of the Jogo do Bicho, editable on the plugin in the admin panel.</summary>
/// <remarks>
/// The owner's of 20 December 2026: the draw at 22:00 in Brasília, no bets from then until midnight, the fixed pay of
/// the real game and a limit of 5,000 WCoin a day for each account, whichever of its characters bets. The last two, three
/// and four digits have lower limits of their own, so one lucky bet can't print millions of WCoin and each kind's top prize is above the one before.
/// </remarks>
public sealed class BichoSettings
{
    /// <summary>Gets or sets the NPC who takes the bets: the Bicheiro in the bar of Lorencia.</summary>
    public short NpcNumber { get; set; } = 603;

    /// <summary>Gets or sets the hours the draw's clock is off UTC: Brasília, which has no summer time since 2019.</summary>
    public int UtcOffsetHours { get; set; } = -3;

    /// <summary>Gets or sets the hour of the draw; bets close then and open again at midnight for the next day.</summary>
    public int DrawHour { get; set; } = 22;

    /// <summary>Gets or sets the smallest bet, in WCoin.</summary>
    public int MinimumBet { get; set; } = 10;

    /// <summary>Gets or sets the WCoin an account may bet in a day, over all kinds.</summary>
    public int DailyLimit { get; set; } = 5000;

    /// <summary>Gets or sets the WCoin an account may bet in a day on each kind: animal, two, three and four digits; 0 for no own limit.</summary>
    public List<int> KindLimits { get; set; } = [0, 2000, 500, 100];

    /// <summary>Gets or sets the pay of each kind, as a multiple of the bet: animal, two, three and four digits.</summary>
    public List<int> Pays { get; set; } = [18, 60, 600, 4000];

    /// <summary>
    /// Gets or sets the 25 animals, as monster numbers, in the order of their groups: the first owns 01 to 04, the last 97 to 00.
    /// </summary>
    public List<short> Animals { get; set; } =
    [
        3, 2, 0, 26, 27, 28, 12, 24, 19, 22, 5, 62, 41, 37, 11, 45, 46, 60, 69, 306, 353, 418, 419, 313, 457,
    ];

    /// <summary>Gets or sets how many past draws the window lists.</summary>
    public int ResultsShown { get; set; } = 7;
}
