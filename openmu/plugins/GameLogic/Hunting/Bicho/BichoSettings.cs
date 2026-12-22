// <copyright file="BichoSettings.cs" company="MUnique">
// Licensed under the MIT License. See LICENSE file in the project root for full license information.
// </copyright>

namespace MUnique.OpenMU.GameLogic.Hunting.Bicho;

/// <summary>The rules of the Jogo do Bicho, editable on the plugin in the admin panel.</summary>
/// <remarks>
/// The owner's of 20 December 2026: a fixed pay and a limit of 5,000 WCoin a day for each account, whichever of its
/// characters bets. The same day the owner kept only the bet on the animal, at 15x, and the draw became a number of two
/// digits. On 22 December 2026 one draw a day was too slow: four a day, every six hours, the bets closed only at the
/// draw and open again a minute later, with a warning five minutes before.
/// </remarks>
public sealed class BichoSettings
{
    /// <summary>Gets or sets the NPC who takes the bets: the Bicheiro in the bar of Lorencia.</summary>
    public short NpcNumber { get; set; } = 603;

    /// <summary>Gets or sets the hours the draw's clock is off UTC: Brasília, which has no summer time since 2019.</summary>
    public int UtcOffsetHours { get; set; } = -3;

    /// <summary>Gets or sets the hours of the draws, in the clock of <see cref="UtcOffsetHours"/>; the first is a day's draw 1.</summary>
    public List<int> DrawHours { get; set; } = [4, 10, 16, 22];

    /// <summary>Gets or sets how many minutes before a draw everyone is told the bets close.</summary>
    public int ClosingWarningMinutes { get; set; } = 5;

    /// <summary>Gets or sets how many seconds after a draw the bets for the next one open.</summary>
    public int ReopenSeconds { get; set; } = 60;

    /// <summary>Gets or sets the smallest bet, in WCoin.</summary>
    public int MinimumBet { get; set; } = 10;

    /// <summary>Gets or sets the WCoin an account may bet in a day, over all kinds.</summary>
    public int DailyLimit { get; set; } = 5000;

    /// <summary>Gets or sets the pay of a winning bet, as a multiple of it.</summary>
    public int Pay { get; set; } = 15;

    /// <summary>
    /// Gets or sets the 25 animals, as monster numbers, in the order of their groups: the first owns 01 to 04, the last 97 to 00.
    /// </summary>
    public List<short> Animals { get; set; } =
    [
        3, 2, 0, 26, 27, 28, 12, 24, 19, 22, 5, 62, 41, 37, 11, 45, 46, 60, 69, 306, 353, 418, 455, 313, 457,
    ];

    /// <summary>Gets or sets how many past draws the window lists.</summary>
    public int ResultsShown { get; set; } = 7;
}
