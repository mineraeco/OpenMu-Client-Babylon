// <copyright file="TowerRooms.cs" company="MUnique">
// Licensed under the MIT License. See LICENSE file in the project root for full license information.
// </copyright>

namespace MUnique.OpenMU.GameLogic.Hunting.Tower;

using MUnique.OpenMU.Pathfinding;

/// <summary>
/// The rooms of the tower map, as the map generator wrote them (mekkamu-memo, torre-infinita/planta-torre.py, its rooms.cs).
/// A visit starts in the hall behind the corridor; every later floor is a room picked at random.
/// </summary>
internal static class TowerRooms
{
    public static readonly TowerRoom[] All =
    [
        new("hall", (148, 152, 175, 179), (160, 180, 162, 182), new(161, 155), []),
        new("swamp", (100, 152, 127, 179), (112, 180, 114, 182), new(113, 155), []),
        new("maze", (196, 152, 223, 179), (208, 180, 210, 182), new(209, 153), []),
        new("traps", (100, 84, 127, 111), (112, 112, 114, 114), new(113, 87), [new(101, 102, 94), new(101, 105, 93), new(101, 108, 92), new(101, 110, 94), new(101, 114, 94), new(101, 117, 93), new(101, 120, 93), new(101, 123, 92), new(101, 126, 94), new(101, 101, 102), new(101, 104, 102), new(101, 107, 101), new(101, 111, 102), new(101, 113, 102), new(101, 117, 101), new(101, 119, 101), new(101, 123, 102), new(101, 126, 101), new(100, 102, 89), new(100, 125, 89), new(100, 102, 108), new(100, 125, 108), new(102, 100, 88), new(102, 127, 88), new(102, 100, 94), new(102, 127, 94), new(102, 100, 100), new(102, 127, 100), new(102, 100, 106), new(102, 127, 106)]),
        new("cross", (148, 84, 175, 111), (160, 112, 162, 114), new(161, 87), []),
        new("swampTraps", (196, 84, 223, 111), (208, 112, 210, 114), new(209, 87), [new(101, 198, 98), new(101, 202, 98), new(101, 206, 98), new(101, 210, 97), new(101, 213, 98), new(101, 217, 99), new(101, 222, 98), new(100, 198, 89), new(100, 221, 89), new(100, 198, 108), new(100, 221, 108)]),
    ];

    public static TowerRoom First => All[0];

    /// <summary>Picks the room of the next floor, never the one just played.</summary>
    public static TowerRoom PickNext(TowerRoom current, Random random)
    {
        var index = random.Next(All.Length - 1);
        return All[index >= Array.IndexOf(All, current) ? index + 1 : index];
    }
}

/// <summary>A room of the tower: its floor, the gate in its north wall, where a player arrives, and its traps.</summary>
/// <param name="Name">The kind of the room, for the client: hall, swamp, maze, traps, cross or swampTraps.</param>
internal sealed record TowerRoom(string Name, (byte StartX, byte StartY, byte EndX, byte EndY) Area, (byte StartX, byte StartY, byte EndX, byte EndY) Gate, Point Arrival, TowerTrap[] Traps)
{
    public bool Contains(Point point) => point.X >= this.Area.StartX && point.X <= this.Area.EndX && point.Y >= this.Area.StartY && point.Y <= this.Area.EndY;
}

/// <summary>A trap of the Dungeon (100 lance, 101 iron stick, 102 fire) at its tile.</summary>
internal sealed record TowerTrap(short Number, byte X, byte Y);
