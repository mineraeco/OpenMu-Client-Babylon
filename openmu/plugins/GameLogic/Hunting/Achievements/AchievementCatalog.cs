// <copyright file="AchievementCatalog.cs" company="MUnique">
// Licensed under the MIT License. See LICENSE file in the project root for full license information.
// </copyright>

namespace MUnique.OpenMU.GameLogic.Hunting.Achievements;

using System.Runtime.CompilerServices;
using MUnique.OpenMU.DataModel.Configuration;
using MUnique.OpenMU.Interfaces;

/// <summary>One achievement: a definition of the settings, or one of a Spots monster.</summary>
/// <param name="Id">The identifier; a Spots monster's is "monster:" and its number.</param>
/// <param name="Kind">What it counts.</param>
/// <param name="Targets">The monsters, bosses or mini game types it counts.</param>
/// <param name="Goals">The amount of each star.</param>
/// <param name="Stars">The prize of each star.</param>
/// <param name="Title">The title of the last star.</param>
/// <param name="Monster">The Spots monster, or -1 (Bull Fighter is 0).</param>
/// <param name="Map">The map of the Spots monster's first spot, or -1.</param>
/// <param name="Tier">The tier of the Spots monster (0 weak, 1 medium, 2 advanced), or -1.</param>
/// <param name="Name">The Spots monster's name.</param>
internal sealed record CatalogEntry(
    string Id,
    AchievementKind Kind,
    short[] Targets,
    long[] Goals,
    IReadOnlyList<AchievementStar> Stars,
    AchievementTitle? Title,
    short Monster,
    short Map,
    int Tier,
    LocalizedString? Name);

/// <summary>What a character did for one achievement.</summary>
/// <param name="Entry">The achievement.</param>
/// <param name="Amount">The counted amount.</param>
/// <param name="Goals">The goals; a collection's is the size of its tier.</param>
/// <param name="Stars">The reached stars.</param>
internal sealed record AchievementProgress(CatalogEntry Entry, long Amount, long[] Goals, int Stars)
{
    /// <summary>Gets a value indicating whether the character earned the title of the achievement.</summary>
    public bool HasTitle => this.Entry.Title is not null && this.Stars == this.Goals.Length;
}

/// <summary>The counts of one character, as <c>mu_plugins.achievement_state</c> and the game know them.</summary>
internal sealed class AchievementCounts
{
    public Dictionary<string, long> Counts { get; init; } = [];

    public Dictionary<short, long> Bosses { get; init; } = [];

    public long Tower { get; init; }

    public long Coliseum { get; init; }

    public long Resets { get; init; }

    public HashSet<(string Achievement, int Star)> Claims { get; init; } = [];

    public string? Title { get; init; }

    public long Count(string kind, short target) => this.Counts.GetValueOrDefault(kind + ":" + target);
}

/// <summary>The achievements of a game configuration with the current settings, and how far a character got.</summary>
internal static class AchievementCatalog
{
    private static readonly ConditionalWeakTable<GameConfiguration, Built> Cache = new();

    /// <summary>The settings' achievements, then one for each Spots monster, by map and level.</summary>
    public static IReadOnlyList<CatalogEntry> Get(GameConfiguration configuration, AchievementSettings settings)
    {
        if (Cache.TryGetValue(configuration, out var built) && ReferenceEquals(built.Settings, settings))
        {
            return built.Entries;
        }

        built = new Built(settings, Build(configuration, settings));
        Cache.AddOrUpdate(configuration, built);
        return built.Entries;
    }

    /// <summary>The monsters whose kills are counted: the Spots monsters and those of a kill achievement.</summary>
    public static ISet<short> CountedMonsters(GameConfiguration configuration, AchievementSettings settings)
    {
        Get(configuration, settings);
        return Cache.TryGetValue(configuration, out var built) ? built.Monsters : new HashSet<short>();
    }

    /// <summary>The progress of every achievement.</summary>
    public static IReadOnlyList<AchievementProgress> Evaluate(IReadOnlyList<CatalogEntry> entries, AchievementCounts counts, short[]? collectionSkipsMaps = null)
    {
        var result = new List<AchievementProgress>(entries.Count);
        foreach (var entry in entries)
        {
            var amount = entry.Kind switch
            {
                AchievementKind.Resets => counts.Resets,
                AchievementKind.TowerFloor => counts.Tower,
                AchievementKind.Zen => counts.Count("zen", 0),
                AchievementKind.PlayerKills => counts.Count("pk", 0),
                AchievementKind.ColiseumWins => counts.Coliseum,
                AchievementKind.MonsterKills => entry.Targets.Sum(monster => counts.Count("kill", monster)),
                AchievementKind.BossKills => entry.Targets.Sum(monster => counts.Bosses.GetValueOrDefault(monster)),
                AchievementKind.Event => entry.Targets.Sum(type => counts.Count("event", type)),
                AchievementKind.Jewels => entry.Targets.Sum(jewel => counts.Count("jewel", jewel)),
                AchievementKind.WCoinSpent => counts.Count("wcoin", 0),
                AchievementKind.Casino => counts.Count("casino", 0),
                AchievementKind.Bicho => counts.Count("bicho", 0),
                _ => -1,
            };
            if (amount >= 0)
            {
                result.Add(new AchievementProgress(entry, amount, entry.Goals, StarsOf(entry.Goals, amount)));
            }
        }

        // The collections read the others.
        foreach (var entry in entries.Where(e => e.Kind == AchievementKind.MapCollection))
        {
            var members = result.Where(p => p.Entry.Monster >= 0 && p.Entry.Map == entry.Map).ToList();
            var done = members.Count(p => p.Stars >= p.Goals.Length);
            result.Add(new AchievementProgress(entry, done, [Math.Max(1, members.Count)], members.Count > 0 && done >= members.Count ? 1 : 0));
        }

        foreach (var entry in entries.Where(e => e.Kind is AchievementKind.MonsterCollection or AchievementKind.AllBosses))
        {
            var members = entry.Kind == AchievementKind.AllBosses
                ? result.Where(p => p.Entry.Kind == AchievementKind.BossKills).ToList()
                : result.Where(p => p.Entry.Monster >= 0 && p.Entry.Tier == entry.Targets.ElementAtOrDefault(0)
                                    && collectionSkipsMaps?.Contains(p.Entry.Map) != true).ToList();
            var required = entry.Kind == AchievementKind.AllBosses ? int.MaxValue : entry.Targets.ElementAtOrDefault(1);
            var done = members.Count(p => p.Stars >= Math.Min(required, p.Goals.Length));
            long[] goals = [Math.Max(1, members.Count)];
            result.Add(new AchievementProgress(entry, done, goals, members.Count > 0 && done >= members.Count ? 1 : 0));
        }

        return result;
    }

    private static int StarsOf(long[] goals, long amount) => goals.Count(goal => amount >= goal);

    private static List<CatalogEntry> Build(GameConfiguration configuration, AchievementSettings settings)
    {
        var entries = settings.Achievements
            .Where(a => !string.IsNullOrEmpty(a.Id) && a.Goals.Length > 0)
            .Select(a => new CatalogEntry(a.Id, a.Kind, a.Targets, a.Goals, a.Stars, a.Title, -1, -1, -1, null))
            .ToList();
        var tiers = settings.MonsterTiers;
        var home = HomeMaps(configuration);
        foreach (var monster in HuntingSpots.Monsters(configuration).GroupBy(spot => spot.Monster))
        {
            var spots = monster.Select(spot => (spot.Map, Tier: TierOf(settings, spot.Map))).OrderBy(spot => spot.Tier).ToList();
            var tier = Math.Min(spots[0].Tier, tiers.Count - 1);
            if (tier < 0)
            {
                continue;
            }

            entries.Add(new CatalogEntry(
                "monster:" + monster.Key,
                AchievementKind.MonsterKills,
                [monster.Key],
                settings.EliteMonsters.Contains(monster.Key) && settings.EliteGoals.Length > 0 ? settings.EliteGoals : tiers[tier].Goals,
                tiers[tier].Stars,
                settings.MonsterTitle,
                monster.Key,
                home.TryGetValue(monster.Key, out var homeMap) ? homeMap : spots[0].Map,
                tier,
                monster.First().Name));
        }

        foreach (var mapTitle in settings.MapTitles)
        {
            if (!entries.Any(e => e.Monster >= 0 && e.Map == mapTitle.Map)
                || configuration.Maps.FirstOrDefault(m => m.Number == mapTitle.Map) is not { } map)
            {
                continue;
            }

            var tier = TierOf(settings, mapTitle.Map);
            var bonus = settings.MapTitleBonus.Length == 0 ? 0 : settings.MapTitleBonus[Math.Min(tier, settings.MapTitleBonus.Length - 1)];
            entries.Add(new CatalogEntry(
                "map:" + mapTitle.Map,
                AchievementKind.MapCollection,
                [mapTitle.Map],
                [1],
                [new AchievementStar()],
                new AchievementTitle { Id = mapTitle.Title, Attack = bonus, Defense = bonus },
                -1,
                mapTitle.Map,
                tier,
                map.Name));
        }

        return entries;
    }

    /// <summary>
    /// The map each monster is listed under: the one with most of its spawn areas, so that e.g. the monsters of
    /// Kanturu with a Spot in the Arena are listed under Kanturu (owner, 14 December 2026).
    /// </summary>
    private static Dictionary<short, short> HomeMaps(GameConfiguration configuration)
        => configuration.Maps
            .SelectMany(map => map.MonsterSpawns
                .Where(area => area.MonsterDefinition is not null)
                .Select(area => (Monster: area.MonsterDefinition!.Number, Map: map.Number)))
            .GroupBy(spawn => spawn.Monster)
            .ToDictionary(
                group => (short)group.Key,
                group => group.GroupBy(spawn => spawn.Map).OrderByDescending(map => map.Count()).ThenBy(map => map.Key).First().Key);

    private static int TierOf(AchievementSettings settings, short map)
        => settings.WeakMaps.Contains(map) ? 0 : settings.MediumMaps.Contains(map) ? 1 : 2;

    private sealed class Built
    {
        public Built(AchievementSettings settings, List<CatalogEntry> entries)
        {
            this.Settings = settings;
            this.Entries = entries;
            this.Monsters = entries.Where(e => e.Kind == AchievementKind.MonsterKills).SelectMany(e => e.Targets).ToHashSet();
        }

        public AchievementSettings Settings { get; }

        public IReadOnlyList<CatalogEntry> Entries { get; }

        public HashSet<short> Monsters { get; }
    }
}
