// <copyright file="PlaytimeRewardsPlugIn.cs" company="MUnique">
// Licensed under the MIT License. See LICENSE file in the project root for full license information.
// </copyright>

namespace MUnique.OpenMU.GameLogic.Hunting;

using System.Collections.Concurrent;
using System.Runtime.InteropServices;
using MUnique.OpenMU.GameLogic.PlugIns;
using MUnique.OpenMU.GameLogic.PlugIns.PeriodicTasks;
using MUnique.OpenMU.GameServer.RemoteView;
using MUnique.OpenMU.Persistence.EntityFramework;
using MUnique.OpenMU.PlugIns;
using MUnique.OpenMU.Persistence;
using Npgsql;

/// <summary>Records live sessions independently of browser timers or the rewards window.</summary>
[PlugIn]
[Guid("2fcaed99-1d9a-46bc-9a34-991540211c61")]
[Display(Name = "MekkaMU playtime", Description = "Counts time in game for daily and weekly rewards.")]
public sealed class PlaytimeRewardsPlugIn : IPeriodicTaskPlugIn, IPlayerStateChangedPlugIn
{
    internal static readonly Lazy<string> ConnectionString = new(() => new ConfigFileDatabaseConnectionStringProvider()
        .GetConnectionSetting(typeof(GuildContext)).ConnectionString!);
    private readonly PerServerSchedule _schedule = new();
    private readonly ConcurrentDictionary<Player, Session> _sessions = new();

    public void ForceStart() => this._schedule.ForceStart();

    public async ValueTask PlayerStateChangedAsync(Player player, State previousState, State currentState)
    {
        if (player is not RemotePlayer) return;
        if (currentState == PlayerState.EnteredWorld && player.Account is { IsBot: false } account)
        {
            this._sessions.TryAdd(player, new Session(account.GetId(), DateTime.UtcNow));
        }
        else if ((currentState == PlayerState.CharacterSelection || currentState.IsDisconnectedOrFinished()) &&
                 this._sessions.TryRemove(player, out var session))
        {
            await CreditAsync(session, DateTime.UtcNow).ConfigureAwait(false);
        }
    }

    public async ValueTask ExecuteTaskAsync(GameContext gameContext)
    {
        if (!this._schedule.TryStartRun(gameContext, TimeSpan.FromSeconds(20))) return;
        var now = DateTime.UtcNow;
        foreach (var pair in this._sessions)
        {
            if (pair.Key.GameContext == gameContext)
                await CreditAsync(pair.Value, now).ConfigureAwait(false);
        }
    }

    private static async ValueTask CreditAsync(Session session, DateTime until)
    {
        // Parallel logout/timer intervals are deduplicated by the account's SQL high-water mark.
        var since = new DateTime(Interlocked.Read(ref session.ThroughTicks), DateTimeKind.Utc);
        if (since >= until) return;
        await using var db = new NpgsqlConnection(ConnectionString.Value);
        await db.OpenAsync().ConfigureAwait(false);
        await using var cmd = new NpgsqlCommand("SELECT mu_plugins.credit_play(@account,@since,@until)", db);
        cmd.Parameters.AddWithValue("account", session.Account);
        cmd.Parameters.AddWithValue("since", since);
        cmd.Parameters.AddWithValue("until", until);
        await cmd.ExecuteNonQueryAsync().ConfigureAwait(false);
        Interlocked.CompareExchange(ref session.ThroughTicks, until.Ticks, since.Ticks);
    }

    private sealed class Session(Guid account, DateTime start)
    {
        public Guid Account { get; } = account;
        public long ThroughTicks = start.Ticks;
    }
}
