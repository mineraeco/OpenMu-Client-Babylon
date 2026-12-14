// <copyright file="MiniBossJewelPlugIn.cs" company="MUnique">
// Licensed under the MIT License. See LICENSE file in the project root for full license information.
// </copyright>

namespace MUnique.OpenMU.GameLogic.Hunting;

using System.Runtime.InteropServices;
using MUnique.OpenMU.GameLogic.NPC;
using MUnique.OpenMU.GameLogic.PlugIns;
using MUnique.OpenMU.PlugIns;

/// <summary>
/// The map mini-bosses (Ice Queen, Gorgon) always drop one random jewel besides their own roll. Not inside a
/// mini-game: the Devil Square bosses keep their own jewels (<see cref="DevilSquarePrizesPlugIn"/>).
/// </summary>
[PlugIn]
[Guid("5e0c3f8a-7d1b-4c62-9a4e-2f6b8d1c7e35")]
[Display(Name = "MekkaMU mini-boss jewel", Description = "Ice Queen and Gorgon always drop one random jewel on their maps.")]
public sealed class MiniBossJewelPlugIn : IAttackableGotKilledPlugIn, ISupportCustomConfiguration<MiniBossJewelSettings>, ISupportDefaultCustomConfiguration
{
    public MiniBossJewelSettings? Configuration { get; set; }

    public object CreateDefaultConfig() => new MiniBossJewelSettings();

    public async ValueTask AttackableGotKilledAsync(IAttackable killed, IAttacker? killer)
    {
        var settings = this.Configuration ??= new MiniBossJewelSettings();
        if (killed is not Monster { SummonedBy: null } monster || killer.GetResponsiblePlayer() is not { } player
            || player.CurrentMiniGame is not null || !settings.Monsters.Contains(monster.Definition.Number) || settings.Jewels.Length == 0)
        {
            return;
        }

        var jewel = settings.Jewels[Random.Shared.Next(settings.Jewels.Length)];
        await DevilSquarePrizesPlugIn.DropAsync(monster, player, (byte)jewel[0], jewel[1]).ConfigureAwait(false);
    }
}

/// <summary>The MekkaMU mini-boss jewel: which monsters and which jewels.</summary>
public sealed class MiniBossJewelSettings
{
    /// <summary>The map mini-bosses: Ice Queen and Gorgon.</summary>
    public short[] Monsters { get; set; } = [25, 18];

    /// <summary>The jewels as group and number: Bless, Soul, Life, Creation, Guardian, Harmony and Chaos.</summary>
    public short[][] Jewels { get; set; } = [[14, 13], [14, 14], [14, 16], [14, 22], [14, 31], [14, 42], [12, 15]];
}
