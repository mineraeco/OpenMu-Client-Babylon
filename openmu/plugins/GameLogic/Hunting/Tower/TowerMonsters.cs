// <copyright file="TowerMonsters.cs" company="MUnique">
// Licensed under the MIT License. See LICENSE file in the project root for full license information.
// </copyright>

namespace MUnique.OpenMU.GameLogic.Hunting.Tower;

using System.Collections.Concurrent;
using MUnique.OpenMU.AttributeSystem;
using MUnique.OpenMU.DataModel.Configuration;
using MUnique.OpenMU.GameLogic.Attributes;
using Model = MUnique.OpenMU.Persistence.BasicModel;

/// <summary>Builds the monsters of a floor: the look and the moves of a known monster with the strength of the floor's level.</summary>
internal static class TowerMonsters
{
    // One kind of monster per common floor, the next one on each floor, roughly from the weakest look to the strongest
    // (owner, 14 December 2026: Spider, Goblin, Budge Dragon, Chain Scorpion, Strange Rabbit, Polluted Butterfly...).
    // After the last entry the list starts again. The strength comes from the floor, not from the monster.
    private static readonly short[] Common =
    [
        3, 26, 2, 27, 418, 419, 0, 1, 420, 4, 28, 6, 421, 29, 7, 14, 12, 422, 30, 31, 423, 32, 33, 24, 23, 22, 424, 11, 5, 21,
        425, 19, 17, 13, 20, 15, 8, 16, 9, 10, 36, 39, 34, 40, 37, 41, 35, 57, 58, 60, 61, 62, 65, 72, 74, 71, 304, 305, 306,
        290, 291, 294, 350, 351, 352, 356, 357, 358, 310, 312, 313, 549, 551, 550, 554, 555, 556, 557, 558, 559, 562, 563, 564,
        480, 482, 484, 486, 487, 489, 518, 519, 520, 569, 571, 573, 574, 575, 576,
    ];

    private static readonly short[] Bosses =
        [18, 25, 38, 44, 59, 77, 66, 63, 135, 309, 82, 295, 340, 349, 504, 505, 506, 507, 508, 509, 510, 511, 361, 563, 275];

    // Level, health, minimum and maximum damage, defense, attack rate and defense rate of the common
    // monsters of the hunting maps. Values between two rows are interpolated.
    private static readonly double[][] Curve =
    [
        [2, 30, 4, 7, 1, 8, 1], [10, 165, 26, 31, 10, 44, 10], [20, 600, 75, 80, 25, 100, 25], [30, 900, 105, 110, 37, 150, 37],
        [40, 1600, 130, 135, 60, 200, 47], [50, 3500, 155, 160, 85, 250, 73], [60, 5000, 180, 195, 115, 300, 88], [70, 9000, 240, 270, 180, 350, 115],
        [80, 16000, 310, 340, 230, 460, 160], [90, 34000, 440, 480, 350, 620, 220], [100, 50000, 560, 600, 450, 800, 250], [110, 78000, 700, 750, 550, 1050, 320],
        [120, 96000, 900, 950, 660, 1250, 425], [130, 218000, 1300, 1400, 690, 1500, 800], [140, 240000, 1800, 2300, 780, 2200, 1200],
    ];

    // How each value grows above the last row: (level / 140) to the power of this number.
    private static readonly double[] Growth = [1, 3.5, 1.5, 1.5, 1.2, 1.5, 1.2];

    // The attribute cache of the game is keyed by the definition, so each one is built only once.
    private static readonly ConcurrentDictionary<(short Number, int Level, int HealthPercent, int DamagePercent), MonsterDefinition> Definitions = new();

    public static int GetLevel(TowerSettings rules, int floor)
        => floor * (IsBoss(rules, floor) ? rules.BossLevelsPerFloor : rules.LevelsPerFloor);

    public static bool IsBoss(TowerSettings rules, int floor) => floor % rules.BossStep == 0;

    /// <summary>The monster of a floor; a party's has more health (<paramref name="healthPercent"/> of the usual).</summary>
    public static MonsterDefinition GetDefinition(GameConfiguration configuration, TowerSettings rules, int floor, int healthPercent = 100)
    {
        var level = GetLevel(rules, floor);
        short number;
        if (IsBoss(rules, floor))
        {
            number = Bosses[((floor / rules.BossStep) - 1) % Bosses.Length];
            healthPercent *= rules.BossHealthFactor;
        }
        else
        {
            // The boss floors are skipped, so the common floors walk the list one by one.
            number = Common[(floor - 1 - ((floor - 1) / rules.BossStep)) % Common.Length];
        }

        return Definitions.GetOrAdd((number, level, healthPercent, 100), key => Build(configuration, key));
    }

    /// <summary>A trap of a room, which hits with a part of the damage of the floor's monsters.</summary>
    public static MonsterDefinition GetTrap(GameConfiguration configuration, TowerSettings rules, int floor, short number)
        => Definitions.GetOrAdd((number, GetLevel(rules, floor), 100, rules.TrapDamagePercent), key => Build(configuration, key));

    /// <summary>The health, damage, defense and rates of a common monster of the level, in the order of <see cref="Curve"/>.</summary>
    internal static double[] GetStats(int level)
    {
        var last = Curve[^1];
        if (level >= last[0])
        {
            return last.Select((value, i) => i == 0 ? level : value * Math.Pow(level / last[0], Growth[i])).ToArray();
        }

        var upper = Array.FindIndex(Curve, row => row[0] >= level);
        if (upper == 0)
        {
            return Curve[0];
        }

        var (from, to) = (Curve[upper - 1], Curve[upper]);
        var part = (level - from[0]) / (to[0] - from[0]);
        return from.Select((value, i) => value + ((to[i] - value) * part)).ToArray();
    }

    private static MonsterDefinition Build(GameConfiguration configuration, (short Number, int Level, int HealthPercent, int DamagePercent) key)
    {
        var (number, level, healthPercent, damagePercent) = key;
        var source = configuration.Monsters.First(monster => monster.Number == number);
        var stats = GetStats(level);
        var result = new Model.MonsterDefinition
        {
            Id = Guid.NewGuid(),
            Number = number,
            Designation = source.Designation,
            MoveRange = source.MoveRange,
            AttackRange = source.AttackRange,
            ViewRange = source.ViewRange,
            MoveDelay = source.MoveDelay,
            AttackDelay = source.AttackDelay,
            RespawnDelay = source.RespawnDelay,
            Attribute = source.Attribute,
            // A trap stays a trap, with its own way to attack.
            ObjectKind = source.ObjectKind == NpcObjectKind.Trap ? NpcObjectKind.Trap : NpcObjectKind.Monster,
            IntelligenceTypeName = source.IntelligenceTypeName,
            AttackSkill = source.AttackSkill,
            IsActive = true,
        };
        var values = new Dictionary<AttributeDefinition, float>();
        foreach (var attribute in source.Attributes)
        {
            values[attribute.AttributeDefinition!] = attribute.Value;
        }

        Set(Stats.Level, level);
        Set(Stats.MaximumHealth, Math.Min(stats[1] * healthPercent / 100.0, 2_000_000_000));
        Set(Stats.MinimumPhysBaseDmg, stats[2] * damagePercent / 100.0);
        Set(Stats.MaximumPhysBaseDmg, stats[3] * damagePercent / 100.0);
        Set(Stats.DefenseBase, stats[4]);
        Set(Stats.AttackRatePvm, stats[5]);
        Set(Stats.DefenseRatePvm, stats[6]);
        foreach (var (attribute, value) in values)
        {
            result.Attributes.Add(new Model.MonsterAttribute { Id = Guid.NewGuid(), AttributeDefinition = attribute, Value = value });
        }

        return result;

        void Set(AttributeDefinition stat, double value)
        {
            var definition = values.Keys.FirstOrDefault(attribute => attribute == stat) ?? configuration.Attributes.First(attribute => attribute == stat);
            values[definition] = (float)Math.Round(value);
        }
    }
}
