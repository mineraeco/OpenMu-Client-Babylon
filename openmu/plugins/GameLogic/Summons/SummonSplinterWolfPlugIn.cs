// <copyright file="SummonSplinterWolfPlugIn.cs" company="MUnique">
// Licensed under the MIT License. See LICENSE file in the project root for full license information.
// </copyright>

namespace MUnique.OpenMU.GameLogic.Summons;

using System.Runtime.InteropServices;
using MUnique.OpenMU.DataModel.Configuration;
using MUnique.OpenMU.GameLogic.PlayerActions.Skills;
using MUnique.OpenMU.PlugIns;

/// <summary>
/// Summon Splinter Wolf (skill 37, taught by the Orb of Summoning +7, <c>mekkamu-summons.sql</c>) summons the MekkaMU
/// copy of the Splinter Wolf of Kanturu (602), which the client draws blue. It follows and fights like the other summons.
/// </summary>
[PlugIn]
[Guid("3b7e9c25-6a41-4d8f-9e02-5c1d8a7f4b93")]
[Display(Name = "MekkaMU summon splinter wolf", Description = "The elf's Summon Splinter Wolf (Orb of Summoning +7) summons a blue Splinter Wolf.")]
public sealed class SummonSplinterWolfPlugIn : TargetedSkillDefaultPlugin, ISupportCustomConfiguration<SummonSplinterWolfSettings>, ISupportDefaultCustomConfiguration
{
    /// <summary>The skill number of Summon Splinter Wolf, the Orb of Summoning +7 (Summon Goblin + 7).</summary>
    private const short SummonSplinterWolfSkill = 37;

    /// <inheritdoc />
    public override short Key => SummonSplinterWolfSkill;

    /// <inheritdoc />
    public SummonSplinterWolfSettings? Configuration { get; set; }

    /// <inheritdoc />
    public object CreateDefaultConfig() => new SummonSplinterWolfSettings();

    /// <inheritdoc />
    protected override MonsterDefinition? GetSummonedMonsterDefinition(Player player, Skill skill)
    {
        var monsterNumber = (this.Configuration ??= new SummonSplinterWolfSettings()).MonsterNumber;
        return player.GameContext.Configuration.Monsters.FirstOrDefault(m => m.Number == monsterNumber);
    }
}

/// <summary>The MekkaMU summon splinter wolf: which monster Summon Splinter Wolf summons.</summary>
public sealed class SummonSplinterWolfSettings
{
    /// <summary>Gets or sets the number of the summoned monster. The client draws 602 as the blue Splinter Wolf.</summary>
    public short MonsterNumber { get; set; } = 602;
}
