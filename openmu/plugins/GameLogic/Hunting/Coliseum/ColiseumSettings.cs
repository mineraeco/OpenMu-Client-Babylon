// <copyright file="ColiseumSettings.cs" company="MUnique">
// Licensed under the MIT License. See LICENSE file in the project root for full license information.
// </copyright>

namespace MUnique.OpenMU.GameLogic.Hunting.Coliseum;

/// <summary>The rules of the Coliseum, editable on the plugin in the admin panel.</summary>
public sealed class ColiseumSettings
{
    /// <summary>The rounds a fighter must win: 2 is a best of 3.</summary>
    public int RoundsToWin { get; set; } = 2;

    /// <summary>The seconds of a whole fight. When they run out, the fighter with more rounds wins, else it's a draw.</summary>
    public int FightSeconds { get; set; } = 300;

    /// <summary>The seconds between the accepted challenge and the first round, for the spectators to come and bet.</summary>
    public int StartSeconds { get; set; } = 60;

    /// <summary>The seconds before each round, in which nobody can attack.</summary>
    public int CountdownSeconds { get; set; } = 5;

    /// <summary>The seconds the fighters stay in the Coliseum after the end.</summary>
    public int EndSeconds { get; set; } = 8;

    /// <summary>The seconds an open challenge waits for an opponent.</summary>
    public int ChallengeSeconds { get; set; } = 120;

    /// <summary>The highest WCoin stake of a fight. 0 makes every fight free.</summary>
    public int MaximumStake { get; set; } = 10000;

    /// <summary>The highest WCoin bet of a spectator. 0 turns the bets of the spectators off.</summary>
    public int MaximumBet { get; set; } = 10000;
}
