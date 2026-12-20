// <copyright file="MossCasinoSettings.cs" company="MUnique">
// Licensed under the MIT License. See LICENSE file in the project root for full license information.
// </copyright>

namespace MUnique.OpenMU.GameLogic.Hunting.Casino;

/// <summary>The rules of Moss's casino, editable on the plugin in the admin panel.</summary>
/// <remarks>The prize table is the owner's of 20 December 2026: 25 WCoin a spin, common junk and jewels, rare talismans and bundles.</remarks>
public sealed class MossCasinoSettings
{
    /// <summary>Gets or sets the NPC which runs the casino: Moss the Merchant in Elbeland.</summary>
    public short NpcNumber { get; set; } = 492;

    /// <summary>Gets or sets the WCoin a spin costs.</summary>
    public int Cost { get; set; } = 25;

    /// <summary>Gets or sets how long the client's wheel rolls: the prize shows in the inventory after it.</summary>
    public int RevealMilliseconds { get; set; } = 3400;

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

    /// <summary>Gets or sets the prizes, each with its weight in ten thousandths.</summary>
    public List<MossCasinoPrize> Prizes { get; set; } =
    [
        new() { Kind = MossCasinoPrizeKind.WeakExcellent, Weight = 5200 },
        new() { Kind = MossCasinoPrizeKind.Jewel, Weight = 3700 },
        new() { Kind = MossCasinoPrizeKind.Item, Weight = 400, Group = 14, Number = 53 },
        new() { Kind = MossCasinoPrizeKind.Item, Weight = 300, Group = 14, Number = 170 },
        new() { Kind = MossCasinoPrizeKind.WCoin, Weight = 200, Amount = 100 },
        new() { Kind = MossCasinoPrizeKind.Item, Weight = 75, Group = 12, Number = 30, Level = 2 },
        new() { Kind = MossCasinoPrizeKind.Item, Weight = 75, Group = 12, Number = 31, Level = 2 },
        new() { Kind = MossCasinoPrizeKind.EndgameExcellent, Weight = 40 },
        new() { Kind = MossCasinoPrizeKind.Item, Weight = 10, Group = 14, Number = 96 },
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

    /// <summary>An endgame Excellent item with two options.</summary>
    EndgameExcellent,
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
