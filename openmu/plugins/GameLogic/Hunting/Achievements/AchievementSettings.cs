// <copyright file="AchievementSettings.cs" company="MUnique">
// Licensed under the MIT License. See LICENSE file in the project root for full license information.
// </copyright>

namespace MUnique.OpenMU.GameLogic.Hunting.Achievements;

/// <summary>
/// The achievements of MekkaMU, editable on the plugin in the admin panel (owner's rules of 14 December 2026,
/// mekkamu-memo/mekka-mu/missoes/Conquistas.md). Each achievement has up to three stars: the first gives jewels,
/// the second WCoin and the third a title. The monsters of the Spots get one achievement each, by their tier.
/// </summary>
public sealed class AchievementSettings
{
    /// <summary>The maps whose Spots monsters are weak. A monster takes the lowest tier of its Spots.</summary>
    public short[] WeakMaps { get; set; } = [0, 1, 2, 3, 51];

    /// <summary>The maps whose Spots monsters are medium. Spots on any other map are advanced.</summary>
    public short[] MediumMaps { get; set; } = [4, 7, 8, 10, 33];

    /// <summary>The goals and prizes of the Spots monsters: weak, medium and advanced.</summary>
    public List<AchievementTier> MonsterTiers { get; set; } =
    [
        // Set by the owner on 14 December 2026 (night): 1,000 kills take about 30 minutes, the old 125,000 took months.
        // The goals are totals; the kills never reset between the stars.
        new([500, 2_500, 5_000], [Star(Item(14, 13)), Star(30), Star(0)]),
        new([1_000, 5_000, 10_000], [Star(Item(14, 14), Item(14, 13)), Star(60), Star(0)]),
        new([5_000, 15_000, 30_000], [Star(Item(12, 30)), Star(150), Star(0)]),
    ];

    /// <summary>
    /// The elites of Vulcanus (owner, 22 December 2026): few of them are born, so 30,000 kills took a lifetime. They keep
    /// the prizes of their tier with these goals.
    /// </summary>
    public short[] EliteMonsters { get; set; } = [481, 483, 485, 488, 491];

    /// <summary>The goals of <see cref="EliteMonsters"/>.</summary>
    public long[] EliteGoals { get; set; } = [500, 1_500, 3_000];

    /// <summary>
    /// Every other achievement. The titles of the bosses grow with the boss (owner, 22 December 2026): the mini-bosses
    /// give the least, then the invasions, Kalima and the Imperial Guardian, then Kundun and Erohim, then the bosses of
    /// the new maps, and Medusa the most.
    /// </summary>
    public List<AchievementDefinition> Achievements { get; set; } =
    [
        Define("resets", AchievementKind.Resets, [], [100, 250, 500], Big, Title("noSocialLife", attack: 500, defense: 500)),
        Define("tower", AchievementKind.TowerFloor, [], [50, 150, 250], Big, Title("rapunzel", defense: 500, health: 1_000)),
        Define("zen", AchievementKind.Zen, [], [10_000_000_000, 100_000_000_000, 1_000_000_000_000], Medium, Title("elonMusk", zen: 10)),

        // The mini-bosses: Ice Queen and Gorgon come back in 30 minutes, Hydra and Balrog in 2.5 (owner, 22 December 2026).
        Define("iceQueen", AchievementKind.MonsterKills, [25], [25, 100, 500], Medium, Title("queenThawer", experience: 2)),
        Define("gorgon", AchievementKind.MonsterKills, [18], [25, 100, 500], Medium, Title("stoneProof", defense: 100)),
        Define("hydra", AchievementKind.MonsterKills, [49], [100, 500, 1_500], Medium, Title("fishermansTale", health: 150)),
        Define("balrog", AchievementKind.MonsterKills, [38], [100, 500, 1_500], Medium, Title("youShallNotPass", attack: 150)),

        Define("kalimaIllusions", AchievementKind.BossKills, [161, 181, 189, 197, 267], [50, 200, 500], Big, Title("seenThisMovie", health: 400)),
        Define("kalimaSix", AchievementKind.BossKills, [338], [15, 60, 200], Big, Title("fairIllusionist", attack: 300)),
        Define("kundun", AchievementKind.BossKills, [275], [10, 50, 150], Big, Title("kundunWho", attack: 500)),
        Define("erohim", AchievementKind.BossKills, [295], [10, 50, 150], Big, Title("erohimCollector", defense: 500)),
        Define("selupan", AchievementKind.BossKills, [459], [5, 20, 60], Rare, Title("spiderExterminator", defense: 300, health: 1_000)),
        Define("nightmare", AchievementKind.BossKills, [361], [3, 15, 50], Rare, Title("chronicInsomnia", health: 800)),
        Define("maya", AchievementKind.BossKills, [362, 363], [5, 25, 75], Big, Title("mayaManicure", defense: 600)),
        Define("balgass", AchievementKind.BossKills, [349], [3, 10, 30], Rare, Title("notAfraidOfWolves", attack: 600)),
        Define("gaion", AchievementKind.BossKills, [504], [5, 25, 75], Rare, Title("firedGaion", health: 600)),
        Define("guardians", AchievementKind.BossKills, [505, 506, 507, 508, 509, 510, 511], [10, 50, 150], Big, Title("clubBouncer", defense: 300)),
        Define("golden", AchievementKind.BossKills, [43, 53, 54, 78, 79, 80, 81, 82, 83], [50, 250, 1_000], Big, Title("goldDigger", health: 300)),
        Define("redDragon", AchievementKind.BossKills, [44], [10, 50, 150], Big, Title("dragonTamer", attack: 250)),
        Define("whiteWizard", AchievementKind.BossKills, [135], [10, 50, 150], Big, Title("wandSnatcher", defense: 250)),
        // Medusa returns 8 hours after her death; her title is the strongest of a single boss (owner, 14 December 2026).
        Define("medusa", AchievementKind.BossKills, [561], [5, 10, 25], Rare, Title("perseusHeir", attack: 1_000, defense: 1_000, health: 1_000)),
        Define("allBosses", AchievementKind.AllBosses, [], [1], [Star(0)], Title("bossOfBosses", attack: 1_500, defense: 500, health: 500, mana: 500)),

        Define("pk", AchievementKind.PlayerKills, [], [50, 100, 500], Medium, Title("cpfCanceler", attack: 500)),
        Define("coliseum", AchievementKind.ColiseumWins, [], [25, 100, 500], Big, Title("oneOnOneBoss", attack: 500)),

        // The WCoin of the account spent by the character: in the WCoin shop, at Moss and at the Bicheiro (owner, 22 December 2026).
        Define("wcoinSpent", AchievementKind.WCoinSpent, [], [10_000, 100_000, 500_000], Medium, Title("pixKing", zen: 5)),
        Define("casino", AchievementKind.Casino, [], [250, 1_500, 5_000], Medium, Title("tigerAddict", zen: 2)),
        Define("bicho", AchievementKind.Bicho, [], [50, 250, 1_000], Medium, Title("dreamtOfTheAnimal", experience: 2)),

        Define("devilSquare", AchievementKind.Event, [1], [25, 100, 250], EventPrizes, Title("squareDevil", experience: 2)),
        Define("bloodCastle", AchievementKind.Event, [2], [25, 100, 250], EventPrizes, Title("castleCaretaker", experience: 2)),
        Define("chaosCastle", AchievementKind.Event, [3], [25, 100, 250], EventPrizes, Title("lastOffTheBus", attack: 230)),
        Define("illusionTemple", AchievementKind.Event, [4], [25, 100, 250], EventPrizes, Title("enlightened", experience: 2)),
        Define("doppelganger", AchievementKind.Event, [5], [25, 100, 250], EventPrizes, Title("evilTwin", experience: 2)),
        Define("imperialGuardian", AchievementKind.Event, [7], [25, 100, 250], EventPrizes, Title("evictedGaion", attack: 230)),

        // Jewels picked up from monster drops or given by the server (target: 1 Bless to 7 Chaos, as mu_plugins.achievement_jewel).
        Define("bless", AchievementKind.Jewels, [1], [250, 1_000, 5_000], Jewel(14, 13, 100), Title("blessed", experience: 2)),
        Define("soul", AchievementKind.Jewels, [2], [250, 1_000, 5_000], Jewel(14, 14, 100), Title("soldSoul", experience: 2)),
        Define("chaos", AchievementKind.Jewels, [7], [250, 1_000, 5_000], Jewel(12, 15, 100), Title("agentOfChaos", zen: 2)),
        Define("life", AchievementKind.Jewels, [3], [50, 250, 1_000], Jewel(14, 16, 150), Title("nineLives", health: 500)),
        Define("creation", AchievementKind.Jewels, [4], [50, 250, 1_000], Jewel(14, 22, 150), Title("creationist", zen: 2)),
        Define("guardian", AchievementKind.Jewels, [5], [50, 250, 1_000], Jewel(14, 31, 150), Title("guardianAngel", defense: 270)),
        Define("harmony", AchievementKind.Jewels, [6], [50, 250, 1_000], Jewel(14, 42, 150), Title("peaceAndLove", zen: 2)),

        // A collection counts the Spots monsters of its tier (Targets[0]) which reached the stars of its goal.
        Define("weakCollection", AchievementKind.MonsterCollection, [0, 3], [1], [Star(0)], Title("pestControl", defense: 200)),
        Define("mediumCollection", AchievementKind.MonsterCollection, [1, 3], [1], [Star(0)], Title("bountyHunter", attack: 300)),
        Define("advancedCollection", AchievementKind.MonsterCollection, [2, 2], [1], [Star(0)], Title("massExtinction", attack: 1_000, defense: 1_000)),
    ];

    /// <summary>
    /// The title for the hunting of a map (owner, 19 December 2026): every Spots monster listed under the map with all its
    /// stars. Its attack and defense are <see cref="MapTitleBonus"/> of the map's tier.
    /// </summary>
    public List<AchievementMapTitle> MapTitles { get; set; } =
    [
        new(0, "lorenciaCleaner"),
        new(1, "dungeonGravedigger"),
        new(2, "deviasMelter"),
        new(3, "noriaHunter"),
        new(51, "elbelandRanger"),
        new(4, "lostTowerExorcist"),
        new(7, "atlansCorsair"),
        new(8, "tarkanBedouin"),
        new(10, "icarusPilot"),
        new(33, "aidaLumberjack"),
        new(6, "arenaGladiator"),
        new(37, "kanturuScrapper"),
        new(38, "refineryBreaker"),
        new(56, "swampFrog"),
        new(57, "raklionIcebreaker"),
        new(63, "vulcanusFirefighter"),
    ];

    /// <summary>
    /// The maps whose Spots monsters the weak, medium and advanced collections leave out. None: the Vulcanus
    /// monsters count for the advanced collection too (owner, 19 December 2026, nobody had its title yet).
    /// </summary>
    public short[] CollectionSkipsMaps { get; set; } = [];

    /// <summary>The attack and the defense of a map title, for weak, medium and advanced maps.</summary>
    public int[] MapTitleBonus { get; set; } = [50, 100, 250];

    /// <summary>The WCoin and jewels a monster title of the Spots gives: none, it is only the name.</summary>
    public AchievementTitle MonsterTitle { get; set; } = Title("monsterSlayer");

    private static List<AchievementStar> Big => [Star(Item(12, 30), Item(12, 31)), Star(500), Star(0)];

    private static List<AchievementStar> Rare => [Star(Item(12, 30), Item(12, 31), Item(12, 137)), Star(1_000), Star(0)];

    private static List<AchievementStar> Medium => [Star(Item(12, 141)), Star(300), Star(0)];

    private static List<AchievementStar> EventPrizes => [Star(Item(14, 13, count: 5), Item(14, 14, count: 5)), Star(300), Star(0)];

    /// <summary>A jewel achievement: five of the same jewel, then WCoin, then the title.</summary>
    private static List<AchievementStar> Jewel(byte group, short number, int wcoin) => [Star(Item(group, number, count: 5)), Star(wcoin), Star(0)];

    private static AchievementDefinition Define(string id, AchievementKind kind, short[] targets, long[] goals, List<AchievementStar> stars, AchievementTitle title)
        => new() { Id = id, Kind = kind, Targets = targets, Goals = goals, Stars = stars, Title = title };

    private static AchievementStar Star(int wcoin) => new() { WCoin = wcoin };

    private static AchievementStar Star(params AchievementItem[] items) => new() { Items = [.. items] };

    private static AchievementItem Item(byte group, short number, byte level = 0, int count = 1)
        => new() { Group = group, Number = number, Level = level, Count = count };

    private static AchievementTitle Title(string id, float experience = 0, float zen = 0, int attack = 0, int defense = 0, int health = 0, int mana = 0)
        => new() { Id = id, ExperiencePercent = experience, ZenPercent = zen, Attack = attack, Defense = defense, Health = health, Mana = mana };
}

/// <summary>What an achievement counts.</summary>
public enum AchievementKind
{
    /// <summary>The resets of the character.</summary>
    Resets,

    /// <summary>The highest floor of the infinite tower, solo or party.</summary>
    TowerFloor,

    /// <summary>The Zen collected from monsters (not from merchants, which could be bought back and sold again).</summary>
    Zen,

    /// <summary>Kills of the monsters in <see cref="AchievementDefinition.Targets"/> which gave the character experience.</summary>
    MonsterKills,

    /// <summary>Kills of the bosses in <see cref="AchievementDefinition.Targets"/> with the most damage (the boss ranking).</summary>
    BossKills,

    /// <summary>Every <see cref="BossKills"/> achievement with all its stars.</summary>
    AllBosses,

    /// <summary>Player kills which raised the PK level, the same victim once per hour.</summary>
    PlayerKills,

    /// <summary>Won fights in the Coliseum.</summary>
    ColiseumWins,

    /// <summary>Mini games of the type in <see cref="AchievementDefinition.Targets"/> the character was in at the end.</summary>
    Event,

    /// <summary>The Spots monsters of tier Targets[0] with at least Targets[1] stars; the goal is all of them.</summary>
    MonsterCollection,

    /// <summary>Jewels of the kind in <see cref="AchievementDefinition.Targets"/> picked up from monster drops or given by the server.</summary>
    Jewels,

    /// <summary>The Spots monsters listed under a map (<see cref="AchievementSettings.MapTitles"/>) with all their stars.</summary>
    MapCollection,

    /// <summary>The WCoin the character spent: in the WCoin shop, on Moss's casino and at the Bicheiro.</summary>
    WCoinSpent,

    /// <summary>The spins the character made at Moss's casino (owner, 22 December 2026).</summary>
    Casino,

    /// <summary>The bets the character placed at the Bicheiro (owner, 22 December 2026).</summary>
    Bicho,
}

/// <summary>The title of a map's hunting.</summary>
public sealed class AchievementMapTitle
{
    public AchievementMapTitle()
    {
    }

    public AchievementMapTitle(short map, string title)
    {
        this.Map = map;
        this.Title = title;
    }

    /// <summary>The map number.</summary>
    public short Map { get; set; }

    /// <summary>The identifier of the title, which the client translates. Never rename one.</summary>
    public string Title { get; set; } = string.Empty;
}

/// <summary>One achievement.</summary>
public sealed class AchievementDefinition
{
    /// <summary>The identifier, which the client translates and the claims keep. Never rename one.</summary>
    public string Id { get; set; } = string.Empty;

    public AchievementKind Kind { get; set; }

    public short[] Targets { get; set; } = [];

    /// <summary>The amount for each star, lowest first. One goal is an achievement with a single step.</summary>
    public long[] Goals { get; set; } = [];

    /// <summary>The prize of each star.</summary>
    public List<AchievementStar> Stars { get; set; } = [];

    /// <summary>The title of the last star.</summary>
    public AchievementTitle? Title { get; set; }
}

/// <summary>The goals and prizes which a tier of Spots monsters share.</summary>
public sealed class AchievementTier
{
    public AchievementTier()
    {
    }

    public AchievementTier(long[] goals, List<AchievementStar> stars)
    {
        this.Goals = goals;
        this.Stars = stars;
    }

    public long[] Goals { get; set; } = [];

    public List<AchievementStar> Stars { get; set; } = [];
}

/// <summary>The prize of a star.</summary>
public sealed class AchievementStar
{
    /// <summary>The WCoin for the account.</summary>
    public int WCoin { get; set; }

    public List<AchievementItem> Items { get; set; } = [];
}

/// <summary>An item of a prize.</summary>
public sealed class AchievementItem
{
    public byte Group { get; set; }

    public short Number { get; set; }

    public byte Level { get; set; }

    public int Count { get; set; } = 1;
}

/// <summary>
/// A title and the bonus it gives while the character shows it. Experience and Zen are percent, added to the
/// bonus experience rate and the money rate. Attack adds to the physical, wizardry and curse damage, defense to
/// the final defense, health and mana to their maximum.
/// </summary>
public sealed class AchievementTitle
{
    /// <summary>The identifier, which the client translates. Never rename one.</summary>
    public string Id { get; set; } = string.Empty;

    public float ExperiencePercent { get; set; }

    public float ZenPercent { get; set; }

    public int Attack { get; set; }

    public int Defense { get; set; }

    public int Health { get; set; }

    public int Mana { get; set; }
}
