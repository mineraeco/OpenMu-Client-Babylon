// <copyright file="MossCasinoSettings.cs" company="MUnique">
// Licensed under the MIT License. See LICENSE file in the project root for full license information.
// </copyright>

namespace MUnique.OpenMU.GameLogic.Hunting.Casino;

/// <summary>The rules of Moss's casino, editable on the plugin in the admin panel.</summary>
/// <remarks>
/// The prize table is the owner's of 20 December 2026: 25 WCoin a spin, rare talismans and bundles. The weak Excellent
/// items filled the inventory, so 5 WCoin took their place the same day, and bundles of any jewel, 1,000 WCoin and an
/// Excellent socket item rarer than the talisman of chaos assembly came in. Later that day 10 WCoin came in, with fewer
/// talismans of luck and Billion Coins and 1,000 WCoin less rare.
/// </remarks>
public sealed class MossCasinoSettings
{
    /// <summary>Gets or sets the NPC which runs the casino: Moss the Merchant in Elbeland.</summary>
    public short NpcNumber { get; set; } = 492;

    /// <summary>Gets or sets the WCoin a spin costs.</summary>
    public int Cost { get; set; } = 25;

    /// <summary>Gets or sets how long the client's wheel rolls: the prize shows in the inventory after it.</summary>
    public int RevealMilliseconds { get; set; } = 3400;

    /// <summary>Gets or sets how long the short wheel of a batch rolls.</summary>
    public int BatchRevealMilliseconds { get; set; } = 1400;

    /// <summary>Gets or sets the spins a player may make at once.</summary>
    public List<int> BatchSizes { get; set; } = [1, 10, 50, 100];

    /// <summary>Gets or sets the highest drop level of the weak Excellent items.</summary>
    public int JunkMaximumDropLevel { get; set; } = 40;

    /// <summary>Gets or sets the level which the endgame Excellent items require, the pool of Kalima 7.</summary>
    public int EndgameRequiredLevel { get; set; } = 380;

    /// <summary>Gets or sets the jewels of the single jewel prize.</summary>
    public List<MossCasinoItem> Jewels { get; set; } =
    [
        new() { Group = 14, Number = 13 },
        new() { Group = 14, Number = 14 },
        new() { Group = 14, Number = 16 },
        new() { Group = 12, Number = 15 },
        new() { Group = 14, Number = 22 },
    ];

    /// <summary>Gets or sets the packed jewels of the bundle prize: Bless, Soul, Life, Creation and Chaos.</summary>
    public List<MossCasinoItem> Bundles { get; set; } =
    [
        new() { Group = 12, Number = 30 },
        new() { Group = 12, Number = 31 },
        new() { Group = 12, Number = 136 },
        new() { Group = 12, Number = 137 },
        new() { Group = 12, Number = 141 },
    ];

    /// <summary>Gets or sets the chance in percent that an endgame Excellent item comes with Luck.</summary>
    public int EndgameLuckPercent { get; set; } = 50;

    /// <summary>Gets or sets the prizes, each with its weight in hundred thousandths.</summary>
    public List<MossCasinoPrize> Prizes { get; set; } =
    [
        new() { Kind = MossCasinoPrizeKind.WCoin, Weight = 45000, Amount = 5 },
        new() { Kind = MossCasinoPrizeKind.WCoin, Weight = 12000, Amount = 10 },
        new() { Kind = MossCasinoPrizeKind.Jewel, Weight = 36000 },
        new() { Kind = MossCasinoPrizeKind.WCoin, Weight = 2000, Amount = 100 },
        new() { Kind = MossCasinoPrizeKind.Item, Weight = 1500, Group = 14, Number = 53 },
        new() { Kind = MossCasinoPrizeKind.Bundle, Weight = 1500, Level = 2 },
        new() { Kind = MossCasinoPrizeKind.Item, Weight = 1200, Group = 14, Number = 170 },
        new() { Kind = MossCasinoPrizeKind.EndgameExcellent, Weight = 400 },
        new() { Kind = MossCasinoPrizeKind.WCoin, Weight = 250, Amount = 1000 },
        new() { Kind = MossCasinoPrizeKind.Item, Weight = 100, Group = 14, Number = 96 },
        new() { Kind = MossCasinoPrizeKind.SocketExcellent, Weight = 50 },
    ];
}

/// <summary>What a prize of the casino is.</summary>
public enum MossCasinoPrizeKind
{
    /// <summary>A fixed item: <see cref="MossCasinoPrize.Group"/>, <see cref="MossCasinoPrize.Number"/> and <see cref="MossCasinoPrize.Level"/>.</summary>
    Item,

    /// <summary>One of <see cref="MossCasinoSettings.Jewels"/>.</summary>
    Jewel,

    /// <summary>WCoin for the account: <see cref="MossCasinoPrize.Amount"/>.</summary>
    WCoin,

    /// <summary>A low Excellent item with one option and without luck.</summary>
    WeakExcellent,

    /// <summary>An endgame Excellent item with two options, with Luck at <see cref="MossCasinoSettings.EndgameLuckPercent"/>.</summary>
    EndgameExcellent,

    /// <summary>One of <see cref="MossCasinoSettings.Bundles"/> at <see cref="MossCasinoPrize.Level"/>.</summary>
    Bundle,

    /// <summary>An Excellent socket item with two options, Luck and five sockets.</summary>
    SocketExcellent,
}

/// <summary>One prize of the casino.</summary>
public sealed class MossCasinoPrize
{
    public MossCasinoPrizeKind Kind { get; set; }

    /// <summary>Gets or sets the weight in ten thousandths.</summary>
    public int Weight { get; set; }

    public byte Group { get; set; }

    public short Number { get; set; }

    /// <summary>Gets or sets the item level; for a packed jewel, the tens it holds minus one.</summary>
    public byte Level { get; set; }

    /// <summary>Gets or sets the WCoin of a WCoin prize.</summary>
    public int Amount { get; set; }
}

/// <summary>An item of the jewel prize.</summary>
public sealed class MossCasinoItem
{
    public byte Group { get; set; }

    public short Number { get; set; }
}
