// <copyright file="ColiseumPlugIn.cs" company="MUnique">
// Licensed under the MIT License. See LICENSE file in the project root for full license information.
// </copyright>

namespace MUnique.OpenMU.GameLogic.Hunting.Coliseum;

using System.ComponentModel;
using System.Runtime.InteropServices;
using System.Text.Json;
using MUnique.OpenMU.GameLogic.PlugIns;
using MUnique.OpenMU.GameLogic.Views.Modules;
using MUnique.OpenMU.PlugIns;

/// <summary>The rules of the Coliseum, and how it talks to the clients.</summary>
[PlugIn]
[Guid("b7c3e1a4-2f6d-4c8b-9e05-6a1d3f7c2e94")]
[Display(Name = "MekkaMU coliseum", Description = "PvP fights of two players in the round Coliseum: challenges for everyone or one player, best of 3, free or for WCoin, spectators with their own bets, and a ranking.")]
public sealed class ColiseumPlugIn : IPartyRequestingPlugIn, ISupportCustomConfiguration<ColiseumSettings>, ISupportDefaultCustomConfiguration
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);

    // The board and the fights read the rules of the plugin, which only the plugin manager creates.
    private static ColiseumSettings rules = new();

    internal static ColiseumSettings Rules => rules;

    public ColiseumSettings? Configuration
    {
        get => rules;
        set => rules = value ?? new ColiseumSettings();
    }

    public object CreateDefaultConfig() => new ColiseumSettings();

    /// <summary>Nobody fights in a party in the Coliseum.</summary>
    public async ValueTask PartyRequestingAsync(Player requester, Player target, CancelEventArgs eventArgs)
    {
        if (ColiseumBoard.IsFighting(requester) || ColiseumBoard.IsFighting(target))
        {
            eventArgs.Cancel = true;
            await SendAsync(requester, new { refusal = "party" }).ConfigureAwait(false);
        }
    }

    /// <summary>Sends a state of the Coliseum which the client didn't ask for.</summary>
    internal static async ValueTask SendAsync(Player player, object state)
    {
        var payload = JsonSerializer.SerializeToUtf8Bytes(new { coliseum = state }, Json);
        await player.InvokeViewPlugInAsync<IModulePacketViewPlugIn>(view => view.SendModulePacketAsync("hero", payload)).ConfigureAwait(false);
    }

    /// <summary>Tells every player of the server about a challenge or a result.</summary>
    internal static async ValueTask AnnounceAsync(IGameContext gameContext, object notice)
    {
        var payload = JsonSerializer.SerializeToUtf8Bytes(new { coliseum = new { notice } }, Json);
        await gameContext.ForEachPlayerAsync(player => player.InvokeViewPlugInAsync<IModulePacketViewPlugIn>(view => view.SendModulePacketAsync("hero", payload)).AsTask()).ConfigureAwait(false);
    }
}
