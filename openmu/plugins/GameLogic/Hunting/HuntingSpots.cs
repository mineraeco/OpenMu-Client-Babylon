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
/// told apart from the native ones by their id, md5('browser/hunting-spot/{map id}/{monster}/{x}/{y}'), plus the
/// Vulcanus spots of `deploy/browser-local/mekkamu-gens.sql` (`mekkamu/vulcanus-spot/{map id}/{monster}/{x}/{y}`).
/// </summary>
internal static class HuntingSpots
{
    /// <summary>The spot's area is 5 by 5 squares around its center.</summary>
    private const int Radius = 2;

    /// <summary>On the spot's map, a Move entry is taken when it saves at least this many steps of walking.</summary>
    private const int ShortcutSteps = 30;

    private static readonly ConditionalWeakTable<GameConfiguration, IReadOnlyList<Spot>> Cache = new();

    /// <summary>The spots, sorted by map and monster level, with the map names in the player's language.</summary>
    public static object List(Player player)
    {
        var spots = Get(player.GameContext.Configuration).Where(spot => spot.Listed).ToList();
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
    /// The Move entry to the spot's map with the shortest walk to the spot. On the spot's map it is <see langword="null"/>
    /// unless a Move entry lands clearly closer than the walk from where the player stands (Devias 3 for the Elite Yetis
    /// when the player is in the town). <c>ok</c> is false when the spot is unknown or no Move entry reaches it.
    /// </summary>
    public static async ValueTask<(bool Ok, int? Warp)> RouteAsync(Player player, short map, byte x, byte y)
    {
        if (!Get(player.GameContext.Configuration).Any(spot => spot.Listed && spot.Map == map && spot.X == x && spot.Y == y))
        {
            return (false, null);
        }

        var onMap = player.CurrentMap?.Definition.Number == map && player.CurrentMiniGame is null;
        var target = onMap ? player.CurrentMap : await player.GameContext.GetMapAsync((ushort)map).ConfigureAwait(false);
        if (target is null)
        {
            return (false, null);
        }

        // Walls split some maps, so the gate is chosen by the walk from the spot to it (as the party visit does).
        var steps = AutoPartyPacketPlugIn.WalkingSteps(target.Terrain, new Point(x, y));
        var best = player.GameContext.Configuration.WarpList
            .Where(w => w.IsWarpable && w.Gate?.Map == target.Definition && w.Costs <= player.Money && w.IsAllowedFor(player))
            .Select(w => (Warp: w, Steps: AutoPartyPacketPlugIn.GateSteps(steps, w.Gate!)))
            .Where(e => e.Steps < int.MaxValue)
            .OrderBy(e => e.Steps)
            .ThenBy(e => e.Warp.Costs)
            .Select(e => ((int Index, int Steps)?)(e.Warp.Index, e.Steps))
            .FirstOrDefault();
        if (onMap)
        {
            // The Move costs a loading screen, so it has to save a real walk.
            var position = player.Position;
            var walk = steps[position.X, position.Y];
            return (true, best is { } gate && gate.Steps + ShortcutSteps < walk ? gate.Index : null);
        }

        return (best is not null, best?.Index);
    }

    /// <summary>Each spot's monster and map, in the order of the Spots menu (the achievements of the Spots monsters).</summary>
    public static IEnumerable<(short Monster, short Map, LocalizedString Name)> Monsters(GameConfiguration configuration)
        => Get(configuration).Where(spot => spot.CountsForAchievements).Select(spot => (spot.Monster, spot.Map, spot.Name));

    private static IReadOnlyList<Spot> Get(GameConfiguration configuration)
    {
        return Cache.GetValue(configuration, Find);
    }

    private static IReadOnlyList<Spot> Find(GameConfiguration configuration)
    {
        var spots = new List<Spot>();
        var vulcanusSpots = new Dictionary<(short Map, byte X, byte Y), Spot>();
        var counted = new HashSet<short>();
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
                var areaId = area.GetId();
                var level = (int)(monster.Attributes.FirstOrDefault(a => a.AttributeDefinition == Stats.Level)?.Value ?? 0);
                if (IsSpotId(areaId, "browser/hunting-spot", mapId, monster.Number, x, y))
                {
                    spots.Add(new Spot(map.Number, x, y, monster.Number, monster.Designation, level, CountsForAchievements: true));
                }
                else if (IsSpotId(areaId, "mekkamu/vulcanus-spot", mapId, monster.Number, x, y))
                {
                    var key = (map.Number, x, y);
                    // Each monster of the Vulcanus spots has its achievement (owner, 19 December 2026). The Spots
                    // list shows one row per coordinate, the strongest monster; the others count without a row.
                    if (counted.Add(monster.Number))
                    {
                        spots.Add(new Spot(map.Number, x, y, monster.Number, monster.Designation, level, CountsForAchievements: true, Listed: false));
                    }

                    var candidate = new Spot(map.Number, x, y, monster.Number, monster.Designation, level, CountsForAchievements: false);
                    if (!vulcanusSpots.TryGetValue(key, out var existing)
                        || candidate.Level > existing.Level
                        || (candidate.Level == existing.Level && candidate.Monster > existing.Monster))
                    {
                        vulcanusSpots[key] = candidate;
                    }
                }
            }
        }

        spots.AddRange(vulcanusSpots.Values);
        return spots.OrderBy(s => s.Map).ThenBy(s => s.Level).ThenBy(s => s.Monster).ThenBy(s => s.X).ThenBy(s => s.Y).ToList();
    }

    private static bool IsSpotId(Guid id, string prefix, string mapId, short monsterNumber, byte x, byte y)
    {
        var hash = MD5.HashData(Encoding.UTF8.GetBytes($"{prefix}/{mapId}/{monsterNumber}/{x}/{y}"));
        return id == Guid.ParseExact(Convert.ToHexString(hash), "N");
    }

    private sealed record Spot(short Map, byte X, byte Y, short Monster, LocalizedString Name, int Level, bool CountsForAchievements, bool Listed = true);
}
