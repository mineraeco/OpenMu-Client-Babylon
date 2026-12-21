// <copyright file="WideShowHitPlugIn.cs" company="MUnique">
// Licensed under the MIT License. See LICENSE file in the project root for full license information.
// </copyright>

namespace MUnique.OpenMU.GameServer.RemoteView.WideStats;

using System.Runtime.InteropServices;
using MUnique.OpenMU.GameServer.RemoteView.World;
using MUnique.OpenMU.Network.PlugIns;
using MUnique.OpenMU.PlugIns;

/// <summary>
/// MekkaMU: a hit, with the damage in the extended packet of 32-bit values for the browser client, which reads it although it logs in as
/// the Season 6 client. With the original packet, damage above 65,535 showed as 65,535 (owner, 21 December 2026).
/// </summary>
[PlugIn]
[Display(Name = "Wide stats: ShowHit", Description = "Sends a hit with 32-bit damage values to the MekkaMU browser client.")]
[Guid("c3b6a1e4-5d27-4f8a-9e10-7a4b2c6d8e06")]
[MinimumClient(6, 3, ClientLanguage.Invariant)]
public class WideShowHitPlugIn : ShowHitExtendedPlugIn
{
    /// <summary>Initializes a new instance of the <see cref="WideShowHitPlugIn"/> class.</summary>
    /// <param name="player">The player.</param>
    public WideShowHitPlugIn(RemotePlayer player)
        : base(player)
    {
    }
}
