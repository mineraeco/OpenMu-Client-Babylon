// <copyright file="MedusaReward.cs" company="MUnique">
// Licensed under the MIT License. See LICENSE file in the project root for full license information.
// </copyright>

namespace MUnique.OpenMU.GameLogic.BossRewards;

using System.Runtime.InteropServices;
using MUnique.OpenMU.DataModel.Configuration;
using MUnique.OpenMU.DataModel.Configuration.Items;
using MUnique.OpenMU.DataModel.Entities;
using MUnique.OpenMU.PlugIns;

/// <summary>
/// Medusa of the Swamp of Calmness drops one Excellent socket item with Luck and two Excellent options (owner, 14 December 2026).
/// Items with five sockets get 3, 4 or 5 of them; items with three get 1, 2 or 3; both at 50%, 35% and 15%.
/// </summary>
[PlugIn]
[Guid("7d3e9a51-2c84-4b6f-a0d7-5e19c3f8b246")]
[Display(Name = "Medusa rewards", Description = "Medusa drops an Excellent socket item with Luck and two Excellent options.")]
public sealed class MedusaReward : BossRewardStrategy
{
    /// <summary>The chance in percent of the fewest, the middle and the most sockets.</summary>
    private static readonly int[] SocketPercents = [50, 35, 15];

    public override short Key => 561;

    protected override bool AlwaysLuck => true;

    public override object CreateDefaultConfig() => new BossRewardSettings
    {
        ExcellentPercent = 100,
        LuckPercent = 100,
        ExcellentOptions = 2,
    };

    public override Item? CreateReward(GameConfiguration configuration)
    {
        var item = base.CreateReward(configuration);
        if (item?.Definition is { } definition)
        {
            item.SocketCount = SocketCount(definition.MaximumSockets, Random.Shared.Next(100));
        }

        return item;
    }

    /// <summary>The sockets of an item which can have <paramref name="maximum"/> of them, for a roll from 0 to 99.</summary>
    internal static int SocketCount(int maximum, int roll)
    {
        var fewest = maximum >= 5 ? 3 : 1;
        var tier = roll < SocketPercents[0] ? 0 : roll < SocketPercents[0] + SocketPercents[1] ? 1 : 2;
        return Math.Min(fewest + tier, maximum);
    }

    protected override bool IsExcellentCandidate(ItemDefinition definition, BossRewardSettings settings)
        => definition.Group <= 11 && definition.MaximumSockets >= 3;
}
