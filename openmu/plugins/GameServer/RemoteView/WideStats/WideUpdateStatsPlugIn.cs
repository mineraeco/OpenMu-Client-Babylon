// <copyright file="WideUpdateStatsPlugIn.cs" company="MUnique">
// Licensed under the MIT License. See LICENSE file in the project root for full license information.
// </copyright>

namespace MUnique.OpenMU.GameServer.RemoteView.WideStats;

using System.Runtime.InteropServices;
using MUnique.OpenMU.GameServer.RemoteView.Character;
using MUnique.OpenMU.Network.PlugIns;
using MUnique.OpenMU.PlugIns;

/// <summary>
/// MekkaMU: the current and maximum health, mana, shield and ability in the extended packet of 32-bit values for the browser client, which reads it although it logs
/// in as the Season 6 client. With the original packet, health above 65,535 wrapped around (owner, 20 December 2026).
/// </summary>
[PlugIn]
[Display(Name = "Wide stats: UpdateStats", Description = "Sends the current and maximum health, mana, shield and ability with 32-bit values to the MekkaMU browser client.")]
[Guid("c3b6a1e4-5d27-4f8a-9e10-7a4b2c6d8e01")]
[MinimumClient(6, 3, ClientLanguage.Invariant)]
public class WideUpdateStatsPlugIn : UpdateStatsExtendedPlugIn
{
    /// <summary>Initializes a new instance of the <see cref="WideUpdateStatsPlugIn"/> class.</summary>
    /// <param name="player">The player.</param>
    public WideUpdateStatsPlugIn(RemotePlayer player)
        : base(player)
    {
    }
}
