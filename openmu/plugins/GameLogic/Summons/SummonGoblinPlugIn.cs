// <copyright file="SummonGoblinPlugIn.cs" company="MUnique">
// Licensed under the MIT License. See LICENSE file in the project root for full license information.
// </copyright>

namespace MUnique.OpenMU.GameLogic.Summons;

using System.Runtime.InteropServices;
using MUnique.OpenMU.DataModel.Configuration;
using MUnique.OpenMU.GameLogic.Attributes;
using MUnique.OpenMU.GameLogic.PlayerActions.Skills;
using MUnique.OpenMU.PlugIns;

/// <summary>
/// The elf's Summon Goblin (skill 30) summons a Goblin of its own (601, <c>mekkamu-goblin.sql</c>) with 1 billion
/// health, which the client draws black with red eyes. The Goblins of the maps and of the events keep the Goblin (26).
/// Without that monster in the configuration, the skill summons the Goblin as before.
/// </summary>
[PlugIn]
[Guid("8d3e6b14-2f7a-4c95-b0d1-6a9e4c2f7b58")]
[Display(Name = "MekkaMU summon goblin", Description = "The elf's Summon Goblin summons the MekkaMU goblin with 1 billion health.")]
public sealed class SummonGoblinPlugIn : TargetedSkillDefaultPlugin, ISupportCustomConfiguration<SummonGoblinSettings>, ISupportDefaultCustomConfiguration
{
    /// <summary>The skill number of Summon Goblin.</summary>
    private const short SummonGoblinSkill = 30;

    /// <inheritdoc />
    public override short Key => SummonGoblinSkill;

    /// <inheritdoc />
    public SummonGoblinSettings? Configuration { get; set; }

    /// <inheritdoc />
    public object CreateDefaultConfig() => new SummonGoblinSettings();

    /// <inheritdoc />
    public override async ValueTask PerformSkillAsync(Player player, IAttackable target, ushort skillId)
    {
        var before = player.Summon?.Item1;
        await base.PerformSkillAsync(player, target, skillId).ConfigureAwait(false);

        // The summon health increase of the master skill tree would raise it above the owner's 1 billion.
        if (player.Summon?.Item1 is { } summon && summon != before && summon.Definition.Number == this.MonsterNumber)
        {
            var maximumHealth = (int)Math.Min(summon.Definition.Attributes.FirstOrDefault(a => a.AttributeDefinition == Stats.MaximumHealth)?.Value ?? 0, int.MaxValue);
            if (maximumHealth > 0 && summon.SpawnArea.MaximumHealthOverride > maximumHealth)
            {
                summon.SpawnArea.MaximumHealthOverride = maximumHealth;
                summon.Health = Math.Min(summon.Health, maximumHealth);
            }
        }
    }

    /// <inheritdoc />
    protected override MonsterDefinition? GetSummonedMonsterDefinition(Player player, Skill skill)
    {
        return player.GameContext.Configuration.Monsters.FirstOrDefault(m => m.Number == this.MonsterNumber)
            ?? base.GetSummonedMonsterDefinition(player, skill);
    }

    private short MonsterNumber => (this.Configuration ??= new SummonGoblinSettings()).MonsterNumber;
}

/// <summary>The MekkaMU summon goblin: which monster the elf's Summon Goblin summons.</summary>
public sealed class SummonGoblinSettings
{
    /// <summary>Gets or sets the number of the summoned monster. The client draws 601 as the black goblin.</summary>
    public short MonsterNumber { get; set; } = 601;
}
