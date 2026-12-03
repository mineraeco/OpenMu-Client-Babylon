// <copyright file="MuHelperPacketPlugIn.cs" company="MUnique">
// Licensed under the MIT License. See LICENSE file in the project root for full license information.
// </copyright>

namespace MUnique.OpenMU.GameLogic.Modules;

using System.Runtime.InteropServices;
using MUnique.OpenMU.GameLogic.Views.Modules;
using MUnique.OpenMU.GameServer.RemoteView.MuHelper;
using MUnique.OpenMU.PlugIns;

/// <summary>Saves the browser Helper's full filters alongside its Season 6 configuration.</summary>
[PlugIn]
[Display(Name = "Browser MU Helper settings", Description = "Persists and restores named equipment filters for offline hunting.")]
[Guid("3d3bf22c-bc1a-46df-abc9-5e0f43c2d142")]
public sealed class MuHelperPacketPlugIn : IModulePacketPlugIn
{
    private const int LegacySize = 257;
    private const int MaximumSize = LegacySize + (12 * ((40 * 4) + 1));

    /// <inheritdoc />
    public string Key => "mu_helper";

    /// <inheritdoc />
    public async ValueTask HandlePacketAsync(Player player, ReadOnlyMemory<byte> payload)
    {
        if (player.SelectedCharacter is not { } character)
        {
            return;
        }

        if (!payload.IsEmpty)
        {
            if (payload.Length is < LegacySize or > MaximumSize || (payload.Span[29] & 0x20) == 0)
            {
                return;
            }

            var blob = payload.ToArray();
#if VIP_TIERS
            // The MekkaMU fork validates equipment-granted skills against the live skill list.
            if (player.SkillList is { } skills)
            {
                MuHelperSettingsSerializer.ClearUnavailableSkills(blob, skills.ContainsSkill);
            }
#endif

            if (MuHelperSettingsSerializer.TryDeserialize(blob) is not { } settings)
            {
                return;
            }

            character.MuHelperConfiguration = blob;
            player.MuHelperSettings = settings;
        }

        if (character.MuHelperConfiguration is { Length: >= LegacySize } saved)
        {
            await player.InvokeViewPlugInAsync<IModulePacketViewPlugIn>(p => p.SendModulePacketAsync(this.Key, saved)).ConfigureAwait(false);
        }
    }
}
