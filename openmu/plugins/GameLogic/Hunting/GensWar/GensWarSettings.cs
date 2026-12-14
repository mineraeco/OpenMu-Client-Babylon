// <copyright file="GensWarSettings.cs" company="MUnique">
// Licensed under the MIT License. See LICENSE file in the project root for full license information.
// </copyright>

namespace MUnique.OpenMU.GameLogic.Hunting.GensWar;

/// <summary>The bonus of the gens which won the last week of the war in Vulcanus, and the size of the ranking.</summary>
public sealed class GensWarSettings
{
    /// <summary>The additional experience of the winners, in percent.</summary>
    public float ExperiencePercent { get; set; } = 20;

    /// <summary>The additional item drop rate of the winners, in percent.</summary>
    public float DropPercent { get; set; } = 10;

    /// <summary>How many members of each gens the ranking shows.</summary>
    public int RankingSize { get; set; } = 10;
}
