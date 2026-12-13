// <copyright file="ColiseumSpawnGatePlugIn.cs" company="MUnique">
// Licensed under the MIT License. See LICENSE file in the project root for full license information.
// </copyright>

namespace MUnique.OpenMU.GameLogic.Hunting.Coliseum;

using System.Runtime.InteropServices;
using MUnique.OpenMU.GameLogic.PlugIns;
using MUnique.OpenMU.PlugIns;

/// <summary>A fighter who died respawns at its own side of the Coliseum, until the fight is over.</summary>
[PlugIn]
[Guid("4e9a2c61-8b3f-4d07-a1e5-c2f8d6b94a17")]
[Display(Name = "MekkaMU coliseum respawn", Description = "Respawns a fighter of the Coliseum at its side.")]
public sealed class ColiseumSpawnGatePlugIn : IPlayerSpawnGateSelectionPlugIn
{
    public ValueTask SelectSpawnGateAsync(Player player, SpawnGateSelectionArgs args)
    {
        if (args.Gate is null && player.CurrentMiniGame is ColiseumContext fight && fight.GetGate(player) is { } gate)
        {
            args.Gate = gate;
        }

        return ValueTask.CompletedTask;
    }
}
