// <copyright file="TowerReward.cs" company="MUnique">
// Licensed under the MIT License. See LICENSE file in the project root for full license information.
// </copyright>

namespace MUnique.OpenMU.GameLogic.Hunting.Tower;

using MUnique.OpenMU.DataModel.Configuration;

/// <summary>What a character gets for the first clear of a floor.</summary>
/// <param name="WCoin">The WCoin.</param>
/// <param name="Items">The items.</param>
internal sealed record TowerReward(int WCoin, IReadOnlyList<TowerRewardItem> Items)
{
    private const short TalismanNumber = 96;

    // The third wings in group 12: Storm, Eternal, Illusion, Ruin, Emperor, Dimension and Overrule.
    private static readonly short[] ThirdWings = [36, 37, 38, 39, 40, 43, 50];

    public static TowerReward Roll(TowerSettings rules, int floor, GameConfiguration configuration, CharacterClass characterClass, Random random)
    {
        var items = GetFixedItems(rules, floor, configuration, characterClass).ToList();
        var wcoin = 0;
        if (items.Count > 0)
        {
            // A floor with the talisman or the wing gives only them.
        }
        else if (floor % rules.BossStep == 0)
        {
            wcoin = rules.GetTier(floor).BossWCoinPerFloor * floor;
        }
        else if (RollAmount(rules.GetTier(floor), random) is { } amount)
        {
            var jewel = rules.Jewels[random.Next(rules.Jewels.Count)];
            items.Add(amount >= 10
                ? new TowerRewardItem(12, jewel.Packed, (byte)((amount / 10) - 1))
                : new TowerRewardItem(jewel.Group, jewel.Number, 0));
        }
        else
        {
            wcoin = rules.FloorWCoin;
        }

        return new TowerReward(wcoin, items);
    }

    /// <summary>The items which the floor always gives, without luck and instead of WCoin and jewels.</summary>
    public static IEnumerable<TowerRewardItem> GetFixedItems(TowerSettings rules, int floor, GameConfiguration configuration, CharacterClass characterClass)
    {
        if (floor % rules.TalismanStep == 0)
        {
            yield return new TowerRewardItem(14, TalismanNumber, 0);
        }

        if (floor == rules.WingFloor && FindWing(configuration, characterClass) is { } wing)
        {
            yield return new TowerRewardItem(12, wing, 0);
        }
    }

    /// <summary>The jewels of a common floor, or null when the roll falls on the WCoin.</summary>
    private static int? RollAmount(TowerRewardTier tier, Random random)
    {
        var roll = random.Next(100);
        foreach (var entry in tier.JewelAmounts)
        {
            roll -= entry.Weight;
            if (roll < 0)
            {
                return entry.Amount;
            }
        }

        return null;
    }

    // Only the last class of a line can wear the wing, but a character may get there before its class change.
    private static short? FindWing(GameConfiguration configuration, CharacterClass characterClass)
    {
        for (var current = characterClass; current is not null; current = current.NextGenerationClass)
        {
            if (configuration.Items.FirstOrDefault(item => item.Group == 12 && ThirdWings.Contains(item.Number)
                && item.QualifiedCharacters.Contains(current)) is { } wing)
            {
                return wing.Number;
            }
        }

        return null;
    }
}

/// <summary>One item of a reward.</summary>
internal sealed record TowerRewardItem(byte Group, short Number, byte Level);
