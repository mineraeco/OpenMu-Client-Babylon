// <copyright file="MarketCurrency.cs" company="MUnique">
// Licensed under the MIT License. See LICENSE file in the project root for full license information.
// </copyright>

namespace MUnique.OpenMU.GameLogic.Marketplace;

using MUnique.OpenMU.DataModel.Configuration;
using MUnique.OpenMU.DataModel.Entities;

/// <summary>Stable currency codes signed by the marketplace service.</summary>
public enum MarketCurrency : byte
{
    Zen, WCoinC, Bless, Soul, Chaos, Life, Creation,
}

internal static class MarketPayment
{
    internal static ItemIdentifier? Jewel(this MarketCurrency currency) => currency switch
    {
        MarketCurrency.Bless => ItemConstants.JewelOfBless,
        MarketCurrency.Soul => ItemConstants.JewelOfSoul,
        MarketCurrency.Chaos => ItemConstants.JewelOfChaos,
        MarketCurrency.Life => ItemConstants.JewelOfLife,
        MarketCurrency.Creation => ItemConstants.JewelOfCreation,
        _ => null,
    };

    internal static JewelMix? Mix(GameConfiguration config, ItemIdentifier jewel) =>
        config.JewelMixes.FirstOrDefault(m => m.SingleJewel?.Group == jewel.Group && m.SingleJewel.Number == jewel.Number);

    internal static int Units(Item item, ItemIdentifier jewel, JewelMix? mix)
    {
        if (item.Definition is not { IsTradable: true } def || item.ItemOptions.Any() || item.ItemSetGroups.Any())
        {
            return 0;
        }

        if (def.Group == jewel.Group && def.Number == jewel.Number && item.Level == 0)
        {
            return 1;
        }

        return mix?.MixedJewel is { } bundle && def.Group == bundle.Group && def.Number == bundle.Number && item.Level <= 2
            ? (item.Level + 1) * 10 : 0;
    }

    internal sealed record Coin(Item Item, byte Slot, int Units);

    /// <summary>Finds an exact payment if possible, otherwise the smallest overpayment. Each bag slot is used once.</summary>
    internal static List<Coin>? Select(IEnumerable<Item> bag, ItemIdentifier jewel, JewelMix? mix, int price)
    {
        var coins = bag.Select(i => new Coin(i, i.ItemSlot, Units(i, jewel, mix)))
            .Where(c => c.Units > 0).OrderBy(c => c.Units).ThenBy(c => c.Slot).ToArray();
        var total = coins.Sum(c => c.Units);
        if (total < price)
        {
            return null;
        }

        var limit = Math.Min(total, price + 29);
        var last = new Coin?[limit + 1];
        foreach (var coin in coins)
        {
            for (var value = limit; value >= coin.Units; value--)
            {
                if (last[value] is null && (value == coin.Units || last[value - coin.Units] is not null))
                {
                    last[value] = coin;
                }
            }
        }

        var selected = new List<Coin>();
        var sum = price;
        while (last[sum] is null)
        {
            sum++;
        }

        while (sum > 0)
        {
            var coin = last[sum]!;
            selected.Add(coin);
            sum -= coin.Units;
        }

        return selected;
    }

    internal static void ChangeBalance(Player player, MarketCurrency currency, int delta)
    {
        if (currency == MarketCurrency.WCoinC)
        {
            player.Account!.WCoinC += delta;
        }
        else if (currency == MarketCurrency.Zen)
        {
            player.Money += delta;
        }
    }
}
