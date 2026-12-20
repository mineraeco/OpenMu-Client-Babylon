// <copyright file="WideUpdateCharacterStatsPlugIn.cs" company="MUnique">
// Licensed under the MIT License. See LICENSE file in the project root for full license information.
// </copyright>

namespace MUnique.OpenMU.GameServer.RemoteView.WideStats;

using System.Runtime.InteropServices;
using MUnique.OpenMU.GameServer.RemoteView.Character;
using MUnique.OpenMU.Network.PlugIns;
using MUnique.OpenMU.PlugIns;

/// <summary>
/// MekkaMU: the character information when it enters the game in the extended packet of 32-bit values for the browser client, which reads it although it logs
/// in as the Season 6 client. With the original packet, health above 65,535 wrapped around (owner, 20 December 2026).
/// </summary>
[PlugIn]
[Display(Name = "Wide stats: UpdateCharacterStats", Description = "Sends the character information when it enters the game with 32-bit values to the MekkaMU browser client.")]
[Guid("c3b6a1e4-5d27-4f8a-9e10-7a4b2c6d8e02")]
[MinimumClient(6, 3, ClientLanguage.Invariant)]
public class WideUpdateCharacterStatsPlugIn : UpdateCharacterStatsExtendedPlugIn
{
    /// <summary>Initializes a new instance of the <see cref="WideUpdateCharacterStatsPlugIn"/> class.</summary>
    /// <param name="player">The player.</param>
    public WideUpdateCharacterStatsPlugIn(RemotePlayer player)
        : base(player)
    {
    }
}
