// <copyright file="SelupanReward.cs" company="MUnique">
// Licensed under the MIT License. See LICENSE file in the project root for full license information.
// </copyright>

namespace MUnique.OpenMU.GameLogic.BossRewards;

using System.Runtime.InteropServices;
using MUnique.OpenMU.DataModel.Configuration;
using MUnique.OpenMU.DataModel.Configuration.Items;
using MUnique.OpenMU.DataModel.Entities;
using MUnique.OpenMU.PlugIns;

/// <summary>Browser-local reward pool for Selupan.</summary>
[PlugIn]
[Guid("b57d7832-a072-4d83-a45d-8ee6ab42babe")]
[Display(Name = "Selupan rewards", Description = "Season 6 boss equipment rewards.")]
public sealed class SelupanReward : BossRewardStrategy
{
    public override short Key => 459;

    public override object CreateDefaultConfig() => new BossRewardSettings
    {
        ExcellentPercent = 100,
        LuckPercent = 50,
        ExcellentOptions = 1,
        SecondExcellentOptionPercent = 50,
    };

    public override Item? CreateReward(GameConfiguration configuration)
    {
        var item = base.CreateReward(configuration);
        if (item?.Definition is { } definition)
        {
            var weapon = definition.Group <= 5;
            item.SocketCount = Random.Shared.Next(weapon ? 3 : 1, Math.Min(weapon ? 5 : 3, (int)definition.MaximumSockets) + 1);
        }

        return item;
    }

    protected override bool IsExcellentCandidate(ItemDefinition definition, BossRewardSettings settings)
        => definition.Group <= 11 && definition.MaximumSockets >= (definition.Group <= 5 ? 3 : 1);
}
