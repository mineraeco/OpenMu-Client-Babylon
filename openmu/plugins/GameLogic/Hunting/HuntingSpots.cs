// <copyright file="HuntingSpots.cs" company="MUnique">
// Licensed under the MIT License. See LICENSE file in the project root for full license information.
// </copyright>

namespace MUnique.OpenMU.GameLogic.Hunting;

using System.Runtime.CompilerServices;
using System.Security.Cryptography;
using System.Text;
using MUnique.OpenMU.DataModel.Configuration;
using MUnique.OpenMU.GameLogic.Attributes;
using MUnique.OpenMU.GameLogic.Modules;
using MUnique.OpenMU.GameLogic.PlayerActions;
using MUnique.OpenMU.Interfaces;
using MUnique.OpenMU.Pathfinding;
using MUnique.OpenMU.Persistence;

/// <summary>
/// The server's own hunting spots for the Spots menu: the spawn areas of `deploy/browser-local/hunting-spots.sql`,
/// told apart from the native ones by their id, md5('browser/hunting-spot/{map id}/{monster}/{x}/{y}').
/// </summary>
internal static class HuntingSpots
{
    /// <summary>The spot's area is 5 by 5 squares around its center.</summary>
    private const int Radius = 2;

    private static readonly ConditionalWeakTable<GameConfiguration, IReadOnlyList<Spot>> Cache = new();

    /// <summary>The spots, sorted by map and monster level, with the map names in the player's language.</summary>
    public static object List(Player player)
    {
        var spots = Get(player.GameContext.Configuration);
        var maps = player.GameContext.Configuration.Maps
            .Where(map => spots.Any(spot => spot.Map == map.Number))
            .ToDictionary(map => map.Number.ToString(), map => map.Name.GetTranslation(player.Culture) ?? map.Name.ToString());
        return new
        {
            maps,
            spots = spots.Select(spot => new
            {
                map = spot.Map,
                spot.X,
                spot.Y,
                monster = spot.Monster,
                name = spot.Name.GetTranslation(player.Culture) ?? spot.Name.ToString(),
                spot.Level,
            }),
        };
    }

    /// <summary>
    /// The Move entry to the spot's map with the shortest walk to the spot, <see langword="null"/> when the player is on
    /// the map already. <c>ok</c> is false when the spot is unknown or no Move entry reaches it.
    /// </summary>
    public static async ValueTask<(bool Ok, int? Warp)> RouteAsync(Player player, short map, byte x, byte y)
    {
        if (!Get(player.GameContext.Configuration).Any(spot => spot.Map == map && spot.X == x && spot.Y == y))
        {
            return (false, null);
        }

        if (player.CurrentMap?.Definition.Number == map && player.CurrentMiniGame is null)
        {
            return (true, null);
        }

        if (await player.GameContext.GetMapAsync((ushort)map).ConfigureAwait(false) is not { } target)
        {
            return (false, null);
        }

        // Walls split some maps, so the gate is chosen by the walk from the spot to it (as the party visit does).
        var steps = AutoPartyPacketPlugIn.WalkingSteps(target.Terrain, new Point(x, y));
        var warp = player.GameContext.Configuration.WarpList
            .Where(w => w.IsWarpable && w.Gate?.Map == target.Definition && w.Costs <= player.Money && w.IsAllowedFor(player))
            .Select(w => (Warp: w, Steps: AutoPartyPacketPlugIn.GateSteps(steps, w.Gate!)))
            .Where(e => e.Steps < int.MaxValue)
            .OrderBy(e => e.Steps)
            .ThenBy(e => e.Warp.Costs)
            .Select(e => (int?)e.Warp.Index)
            .FirstOrDefault();
        return (warp is not null, warp);
    }

    private static IReadOnlyList<Spot> Get(GameConfiguration configuration)
    {
        return Cache.GetValue(configuration, Find);
    }

    private static IReadOnlyList<Spot> Find(GameConfiguration configuration)
    {
        var spots = new List<Spot>();
        foreach (var map in configuration.Maps)
        {
            var mapId = map.GetId().ToString("D");
            foreach (var area in map.MonsterSpawns)
            {
                if (area.MonsterDefinition is not { } monster || area.X2 - area.X1 != 2 * Radius || area.Y2 - area.Y1 != 2 * Radius)
                {
                    continue;
                }

                var x = (byte)(area.X1 + Radius);
                var y = (byte)(area.Y1 + Radius);
                var hash = MD5.HashData(Encoding.UTF8.GetBytes($"browser/hunting-spot/{mapId}/{monster.Number}/{x}/{y}"));
                if (area.GetId() != Guid.ParseExact(Convert.ToHexString(hash), "N"))
                {
                    continue;
                }

                var level = monster.Attributes.FirstOrDefault(a => a.AttributeDefinition == Stats.Level)?.Value ?? 0;
                spots.Add(new Spot(map.Number, x, y, monster.Number, monster.Designation, (int)level));
            }
        }

        return spots.OrderBy(s => s.Map).ThenBy(s => s.Level).ThenBy(s => s.Monster).ThenBy(s => s.X).ThenBy(s => s.Y).ToList();
    }

    private sealed record Spot(short Map, byte X, byte Y, short Monster, LocalizedString Name, int Level);
}
