// <copyright file="HuntingDropsPlugIn.cs" company="MUnique">
// Licensed under the MIT License. See LICENSE file in the project root for full license information.
// </copyright>

namespace MUnique.OpenMU.GameLogic.Hunting;

using System.Runtime.InteropServices;
using MUnique.OpenMU.GameLogic.Attributes;
using MUnique.OpenMU.GameLogic.NPC;
using MUnique.OpenMU.GameLogic.PlugIns;
using MUnique.OpenMU.PlugIns;

/// <summary>One independent event-box roll per hunting kill, plus the high-level wing ingredient.</summary>
[PlugIn]
[Guid("9b30d906-f194-422b-8e4d-0ad9bb360744")]
[Display(Name = "MekkaMU hunting drops", Description = "Independent rolls for hunting boxes and Condor Flames.")]
public sealed class HuntingDropsPlugIn : IAttackableGotKilledPlugIn, ISupportCustomConfiguration<HuntingDropSettings>, ISupportDefaultCustomConfiguration
{
    public HuntingDropSettings? Configuration { get; set; }

    public object CreateDefaultConfig() => new HuntingDropSettings();

    public async ValueTask AttackableGotKilledAsync(IAttackable killed, IAttacker? killer)
    {
        if (killed is not Monster { SummonedBy: null } monster || killer.GetResponsiblePlayer() is not { } player
            || Tower.TowerContext.IsTower(monster.CurrentMap))
        {
            return;
        }

        var rules = this.Configuration ??= new HuntingDropSettings();
        if (rules.BoxMaps.Contains(monster.CurrentMap.MapId) && Random.Shared.NextDouble() < rules.BoxChance)
        {
            byte[] variants = [3, 5, 6];
            await DropAsync(monster, player, 14, 11, variants[Random.Shared.Next(variants.Length)]).ConfigureAwait(false);
        }

        if (Random.Shared.NextDouble() < rules.SignOfLordChance)
        {
            await DropAsync(monster, player, 14, 21, 3).ConfigureAwait(false);
        }

        if (monster.Attributes[Stats.Level] >= rules.FlameMinimumLevel && Random.Shared.NextDouble() < rules.FlameChance)
        {
            await DropAsync(monster, player, 13, 52, 0).ConfigureAwait(false);
        }
    }

    private static async ValueTask DropAsync(Monster monster, Player player, byte group, short number, byte level)
    {
        var definition = player.GameContext.Configuration.Items.FirstOrDefault(i => i.Group == group && i.Number == number && i.IsActive);
        if (definition is null)
        {
            return;
        }

        var item = new TemporaryItem { Definition = definition, Level = level };
        item.Durability = item.GetMaximumDurabilityOfOnePiece();
        IEnumerable<object> owners = player.Party?.PartyList.AsEnumerable() ?? [player];
        var drop = new DroppedItem(item, monster.Position, monster.CurrentMap, null, owners);
        await monster.CurrentMap.AddAsync(drop).ConfigureAwait(false);
        await player.GameContext.PlugInManager.NotifyPlugInsAsync<IMonsterItemDroppedPlugIn>(
            p => p.MonsterItemDroppedAsync(monster, player, drop), player.Logger).ConfigureAwait(false);
    }
}
