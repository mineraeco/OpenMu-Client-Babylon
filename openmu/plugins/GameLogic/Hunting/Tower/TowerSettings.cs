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

    /// <summary>The WCoin of a boss is its floor multiplied by this number.</summary>
    public int BossWCoinPerFloor { get; set; } = 25;

    /// <summary>Every floor with this step gives a Talisman of Chaos Assembly instead of WCoin.</summary>
    public int TalismanStep { get; set; } = 50;

    /// <summary>The floor which gives, instead of WCoin, the third wing of the character's class, without level, luck, skill and options.</summary>
    public int WingFloor { get; set; } = 150;

    /// <summary>The WCoin of a common floor which doesn't give jewels.</summary>
    public int FloorWCoin { get; set; } = 25;

    /// <summary>The chance in percent that a common floor gives jewels instead of WCoin.</summary>
    public int JewelPercent { get; set; } = 80;

    /// <summary>How many jewels come, with the weight of each amount. The weights add up to <see cref="JewelPercent"/>, so each one is the chance of the floor.</summary>
    public List<TowerJewelAmount> JewelAmounts { get; set; } = [new(1, 50), new(10, 15), new(20, 10), new(30, 5)];

    /// <summary>The jewels, Bless and Soul: the loose one and its packed item, whose level 0, 1 and 2 hold 10, 20 and 30.</summary>
    public List<TowerJewel> Jewels { get; set; } =
    [
        new(14, 13, 30), new(14, 14, 31),
    ];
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
