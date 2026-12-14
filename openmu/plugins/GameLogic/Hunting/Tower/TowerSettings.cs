// <copyright file="TowerSettings.cs" company="MUnique">
// Licensed under the MIT License. See LICENSE file in the project root for full license information.
// </copyright>

namespace MUnique.OpenMU.GameLogic.Hunting.Tower;

/// <summary>The rules of the infinite tower, editable on the plugin in the admin panel.</summary>
public sealed class TowerSettings
{
    /// <summary>The seconds to clear a floor.</summary>
    public int FloorSeconds { get; set; } = 300;

    /// <summary>The seconds a player may wait in the entrance or in front of the open gate.</summary>
    public int WaitSeconds { get; set; } = 300;

    /// <summary>The seconds between arriving on a floor and its monsters.</summary>
    public int PauseSeconds { get; set; } = 3;

    public int MonsterCount { get; set; } = 20;

    /// <summary>The level of the monsters of floor 1. Each floor adds it again: 2, 4, 6...</summary>
    public int LevelsPerFloor { get; set; } = 2;

    /// <summary>Every floor with this step has a boss, alone.</summary>
    public int BossStep { get; set; } = 10;

    public int BossLevelsPerFloor { get; set; } = 3;

    /// <summary>How much more health a boss has than a common monster of its level.</summary>
    public int BossHealthFactor { get; set; } = 5;

    /// <summary>The damage of a room's trap, in percent of the damage of the floor's monsters.</summary>
    public int TrapDamagePercent { get; set; } = 50;

    /// <summary>In the party tower, the monsters a common floor gets for each member after the first.</summary>
    public int PartyMonstersPerMember { get; set; } = 5;

    /// <summary>In the party tower, the health in percent which each member after the first adds to the monsters.</summary>
    public int PartyHealthPercentPerMember { get; set; } = 50;

    /// <summary>How far, in tiles, the members of a party may stand from the Tower Keeper to enter with the group.</summary>
    public int PartyEntryRange { get; set; } = 10;

    /// <summary>Every floor with this step gives a Talisman of Chaos Assembly instead of WCoin.</summary>
    public int TalismanStep { get; set; } = 50;

    /// <summary>The floor which gives, instead of WCoin, the third wing of the character's class, without level, luck, skill and options.</summary>
    public int WingFloor { get; set; } = 150;

    /// <summary>The WCoin of a common floor which doesn't give jewels.</summary>
    public int FloorWCoin { get; set; } = 25;

    /// <summary>
    /// The prizes by floor, lowest first; the first tier whose <see cref="TowerRewardTier.UpToFloor"/> reaches the floor
    /// counts, and the last one for every floor above (owner's rules of 14 December 2026).
    /// </summary>
    public List<TowerRewardTier> RewardTiers { get; set; } =
    [
        new(30, 10, [new(1, 70)]),
        new(60, 15, [new(1, 65), new(10, 5)]),
        new(90, 20, [new(1, 50), new(10, 15), new(20, 5)]),
        new(0, 25, [new(1, 40), new(10, 15), new(20, 10), new(30, 5)]),
    ];

    public TowerRewardTier GetTier(int floor) => this.RewardTiers.FirstOrDefault(tier => floor <= tier.UpToFloor) ?? this.RewardTiers[^1];

    /// <summary>The jewels, Bless and Soul: the loose one and its packed item, whose level 0, 1 and 2 hold 10, 20 and 30.</summary>
    public List<TowerJewel> Jewels { get; set; } =
    [
        new(14, 13, 30), new(14, 14, 31),
    ];
}

/// <summary>The prizes of the floors up to <see cref="UpToFloor"/>.</summary>
public sealed class TowerRewardTier
{
    public TowerRewardTier()
    {
    }

    public TowerRewardTier(int upToFloor, int bossWCoinPerFloor, List<TowerJewelAmount> jewelAmounts)
    {
        this.UpToFloor = upToFloor;
        this.BossWCoinPerFloor = bossWCoinPerFloor;
        this.JewelAmounts = jewelAmounts;
    }

    /// <summary>The last floor of the tier; the last tier counts for every floor above.</summary>
    public int UpToFloor { get; set; }

    /// <summary>The WCoin of a boss is its floor multiplied by this number.</summary>
    public int BossWCoinPerFloor { get; set; }

    /// <summary>
    /// How many jewels a common floor gives, with the chance in percent of each amount; the rest of 100 is
    /// <see cref="TowerSettings.FloorWCoin"/>. 10, 20 and 30 come as a bundle.
    /// </summary>
    public List<TowerJewelAmount> JewelAmounts { get; set; } = [];
}

/// <summary>An amount of jewels and how often it comes.</summary>
public sealed class TowerJewelAmount
{
    public TowerJewelAmount()
    {
    }

    public TowerJewelAmount(int amount, int weight)
    {
        this.Amount = amount;
        this.Weight = weight;
    }

    public int Amount { get; set; }

    public int Weight { get; set; }
}

/// <summary>A jewel and the number of its packed item in group 12.</summary>
public sealed class TowerJewel
{
    public TowerJewel()
    {
    }

    public TowerJewel(byte group, short number, short packed)
    {
        this.Group = group;
        this.Number = number;
        this.Packed = packed;
    }

    public byte Group { get; set; }

    public short Number { get; set; }

    public short Packed { get; set; }
}
