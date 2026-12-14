// <copyright file="KillRankingSettings.cs" company="MUnique">
// Licensed under the MIT License. See LICENSE file in the project root for full license information.
// </copyright>

namespace MUnique.OpenMU.GameLogic.Hunting;

/// <summary>The points of each boss on the boss board. A boss which isn't listed gives no points.</summary>
public sealed class KillRankingSettings
{
    public List<BossPoints> Bosses { get; set; } =
    [
        new(161, 1, 24), new(181, 2, 25), new(189, 3, 26), new(197, 4, 27), new(267, 5, 28), new(338, 7, 29), new(275, 10, 36),
        new(295, 8), new(459, 10), new(362, 3), new(363, 3), new(361, 10), new(349, 8),
        new(504, 3), new(505, 3), new(506, 3), new(507, 3), new(508, 3), new(509, 3), new(510, 3), new(511, 3),
        new(43, 1), new(78, 1), new(54, 1), new(53, 1), new(81, 2), new(83, 2), new(79, 2), new(80, 2), new(82, 2),
        new(44, 2), new(135, 3), new(561, 15),
    ];

    /// <summary>Gets the points for a kill of the monster on the map, or 0.</summary>
    public int PointsFor(short monster, ushort map)
        => this.Bosses.FirstOrDefault(boss => boss.Monster == monster && (boss.Map is null || boss.Map == map))?.Points ?? 0;
}

/// <summary>The points of one boss. <see cref="Map"/> limits them to one map, e.g. a Kalima boss which also appears in an event.</summary>
public sealed class BossPoints
{
    public BossPoints()
    {
    }

    public BossPoints(short monster, int points, ushort? map = null)
    {
        this.Monster = monster;
        this.Points = points;
        this.Map = map;
    }

    public short Monster { get; set; }

    public int Points { get; set; }

    public ushort? Map { get; set; }
}
