// <copyright file="ColiseumAttackPlugIn.cs" company="MUnique">
// Licensed under the MIT License. See LICENSE file in the project root for full license information.
// </copyright>

namespace MUnique.OpenMU.GameLogic.Hunting.Coliseum;

using System.ComponentModel;
using System.Runtime.InteropServices;
using MUnique.OpenMU.GameLogic.PlugIns;
using MUnique.OpenMU.PlugIns;

/// <summary>In the Coliseum, the two fighters can only hurt each other while a round runs. Nobody hurts a spectator.</summary>
[PlugIn]
[Guid("d03b7f5e-91c4-4a6b-8e2d-5f17a9c3b860")]
[Display(Name = "MekkaMU coliseum attacks", Description = "Blocks the attacks of the Coliseum between the rounds.")]
public sealed class ColiseumAttackPlugIn : IPlayerAttackRestrictionPlugIn
{
    public void CheckAttack(Player attacker, Player defender, CancelEventArgs eventArgs)
    {
        if (attacker.CurrentMiniGame is ColiseumContext fight)
        {
            eventArgs.Cancel |= defender.CurrentMiniGame != fight || !fight.Has(attacker) || !fight.Has(defender) || !fight.IsRoundRunning;
        }
        else if (defender.CurrentMiniGame is ColiseumContext)
        {
            eventArgs.Cancel = true;
        }
    }
}
