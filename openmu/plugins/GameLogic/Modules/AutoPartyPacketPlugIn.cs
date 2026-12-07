// <copyright file="AutoPartyPacketPlugIn.cs" company="MUnique">
// Licensed under the MIT License. See LICENSE file in the project root for full license information.
// </copyright>

namespace MUnique.OpenMU.GameLogic.Modules;

using System.Runtime.CompilerServices;
using System.Runtime.InteropServices;
using System.Text.Json;
using MUnique.OpenMU.GameLogic.Attributes;
using MUnique.OpenMU.GameLogic.Offline;
using MUnique.OpenMU.GameLogic.PlayerActions;
using MUnique.OpenMU.GameLogic.PlayerActions.Party;
using MUnique.OpenMU.GameLogic.Views.Modules;
using MUnique.OpenMU.Pathfinding;
using MUnique.OpenMU.PlugIns;

/// <summary>Lets the party master advertise vacancies and admit players on this game channel.</summary>
[PlugIn]
[Display(Name = "Browser party recruitment", Description = "Find open parties and transfer party leadership.")]
[Guid("c89edcc9-3e5e-482f-87eb-356f7330513e")]
public sealed class AutoPartyPacketPlugIn : IModulePacketPlugIn
{
    /// <summary>Keeps directory replies within the module packet size even with a full channel.</summary>
    private const int PageSize = 50;

    private static readonly ConditionalWeakTable<IGameContext, Channel> Channels = new();
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);

    /// <inheritdoc />
    public string Key => "party";

    /// <inheritdoc />
    public async ValueTask HandlePacketAsync(Player player, ReadOnlyMemory<byte> payload)
    {
        if (Environment.GetEnvironmentVariable("BROWSER_AUTO_PARTY") != "true" || player.SelectedCharacter is null || payload.Length is 0 or > 256)
        {
            return;
        }

        Request? request;
        try
        {
            request = JsonSerializer.Deserialize<Request>(payload.Span, Json);
        }
        catch (JsonException)
        {
            return;
        }

        if (request is null || request.Op is not ("list" or "open" or "close" or "join" or "transfer" or "locate"))
        {
            return;
        }

        if (request.Op == "locate")
        {
            var target = player.Party?.PartyList.OfType<Player>().FirstOrDefault(p => p.Name == request.Target && p != player);
            var location = await LocateAsync(player, target).ConfigureAwait(false);
            var payloadBytes = JsonSerializer.SerializeToUtf8Bytes(new { request.Id, location }, Json);
            await player.InvokeViewPlugInAsync<IModulePacketViewPlugIn>(v => v.SendModulePacketAsync(this.Key, payloadBytes)).ConfigureAwait(false);
            return;
        }

        var channel = Channels.GetOrCreateValue(player.GameContext);
        await channel.Gate.WaitAsync().ConfigureAwait(false);
        byte[] reply;
        try
        {
            var players = await player.GameContext.GetPlayersAsync().ConfigureAwait(false);
            var maxLevel = player.GameContext.Configuration.MaximumLevel;
            var result = await channel.ApplyAsync(player, request, players, maxLevel).ConfigureAwait(false);
            var openings = players.Where(p => p != player && IsAvailable(p) && IsLeader(p))
                .Select(p => new { Host = p, Rule = channel.RuleFor(p) })
                .Where(entry => entry.Rule is not null)
                .Select(entry => new
                {
                    leader = entry.Host.Name,
                    members = entry.Host.Party?.PartyList.Count ?? 1,
                    capacity = entry.Host.GameContext.Configuration.MaximumPartySize,
                    rule = entry.Rule,
                    eligible = channel.CanJoin(player, entry.Host),
                }).OrderBy(row => row.leader, StringComparer.OrdinalIgnoreCase).ToArray();
            var pages = Math.Max(1, (openings.Length + PageSize - 1) / PageSize);
            var page = Math.Clamp(request.Page, 0, pages - 1);
            reply = JsonSerializer.SerializeToUtf8Bytes(new
            {
                request.Id,
                result,
                own = channel.RuleFor(player.Party?.PartyMaster as Player ?? player),
                members = player.Party?.PartyList.Select(m => new { m.Name, online = IsOnline(m) }).ToArray(),
                maxLevel,
                page,
                pages,
                openings = openings.Skip(page * PageSize).Take(PageSize),
            }, Json);
        }
        finally
        {
            channel.Gate.Release();
        }

        await player.InvokeViewPlugInAsync<IModulePacketViewPlugIn>(v => v.SendModulePacketAsync(this.Key, reply)).ConfigureAwait(false);
    }

    private static bool IsOnline(IPartyMember member) => member.IsConnected && member is not OfflinePlayer;

    private static async ValueTask<Location?> LocateAsync(Player player, Player? target)
    {
        if (target?.CurrentMap is not { } map || player.CurrentMap is null || !IsOnline(target))
        {
            return null;
        }

        var point = target.Position;
        int? warp = null;
        if (player.CurrentMap != map)
        {
            // A shared map number does not grant entry to someone else's event instance.
            if (player.CurrentMap.MapId == map.MapId || map != await player.GameContext.GetMapAsync(map.MapId, false).ConfigureAwait(false))
            {
                return null;
            }

            // Walls split some maps into areas only a gate reaches (Kanturu 3 inside Kanturu Ruins),
            // so the gate is chosen by the walk from the member to it, not by the straight distance.
            var steps = WalkingSteps(map.Terrain, point);
            warp = player.GameContext.Configuration.WarpList
                .Where(w => w.IsWarpable && w.Gate?.Map == map.Definition && w.Costs <= player.Money && w.IsAllowedFor(player))
                .Select(w => (Warp: w, Steps: GateSteps(steps, w.Gate!)))
                .Where(e => e.Steps < int.MaxValue)
                .OrderBy(e => e.Steps)
                .ThenBy(e => e.Warp.Costs)
                .Select(e => (int?)e.Warp.Index).FirstOrDefault();
            if (warp is null)
            {
                return null;
            }
        }

        return target.Party is not null && target.Party == player.Party && target.CurrentMap == map
            ? new Location(map.MapId, point.X, point.Y, warp) : null;
    }

    /// <summary>Steps from the start to every square that can be walked to from it (8 directions); <see cref="int.MaxValue"/> elsewhere.</summary>
    internal static int[,] WalkingSteps(GameMapTerrain terrain, Point start)
    {
        var size = terrain.WalkMap.GetLength(0);
        var steps = new int[size, size];
        for (var x = 0; x < size; x++)
        {
            for (var y = 0; y < size; y++)
            {
                steps[x, y] = int.MaxValue;
            }
        }

        var queue = new Queue<(int X, int Y)>();
        steps[start.X, start.Y] = 0;
        queue.Enqueue((start.X, start.Y));
        while (queue.TryDequeue(out var square))
        {
            var next = steps[square.X, square.Y] + 1;
            for (var dx = -1; dx <= 1; dx++)
            {
                for (var dy = -1; dy <= 1; dy++)
                {
                    var x = square.X + dx;
                    var y = square.Y + dy;
                    if (x < 0 || y < 0 || x >= size || y >= size || steps[x, y] != int.MaxValue || !terrain.WalkMap[x, y])
                    {
                        continue;
                    }

                    steps[x, y] = next;
                    queue.Enqueue((x, y));
                }
            }
        }

        return steps;
    }

    /// <summary>The fewest steps to any square of the gate's area, <see cref="int.MaxValue"/> when none can be walked to.</summary>
    internal static int GateSteps(int[,] steps, DataModel.Configuration.ExitGate gate)
    {
        var best = int.MaxValue;
        for (var x = Math.Min(gate.X1, gate.X2); x <= Math.Max(gate.X1, gate.X2); x++)
        {
            for (var y = Math.Min(gate.Y1, gate.Y2); y <= Math.Max(gate.Y1, gate.Y2); y++)
            {
                best = Math.Min(best, steps[x, y]);
            }
        }

        return best;
    }

    private sealed record Location(ushort Map, byte X, byte Y, int? Warp);

    private static bool IsLeader(Player p) => p.Party is null || p.Party.PartyMaster == p;

    private static bool IsAvailable(Player p) => p.SelectedCharacter is not null && !p.IsTemplatePlayer && p.IsConnected
        && p.PlayerState.CurrentState == PlayerState.EnteredWorld && p.CurrentMiniGame?.Definition.AllowParty is not false;

    private sealed record Request(int Id, string Op, string? Target, int Level, bool Guild, int Page);

    private sealed record Rule(int Level, bool Guild);

    private sealed class Channel
    {
        private readonly ConditionalWeakTable<object, Rule> _rules = new();

        public SemaphoreSlim Gate { get; } = new(1);

        public Rule? RuleFor(Player host)
        {
            if (!IsLeader(host) || host.SelectedCharacter is not { } character)
            {
                return null;
            }

            if (host.Party is { } party)
            {
                if (this._rules.TryGetValue(party, out var partyRule))
                {
                    return partyRule;
                }

                if (this._rules.TryGetValue(character, out var soloRule))
                {
                    this._rules.Remove(character);
                    this._rules.Add(party, soloRule);
                    return soloRule;
                }

                return null;
            }

            return this._rules.TryGetValue(character, out var rule) ? rule : null;
        }

        public bool CanJoin(Player player, Player host) =>
            player != host && player.Party is null && IsAvailable(player) && IsAvailable(host)
            && this.RuleFor(host) is { } rule && player.Attributes is { } stats && stats[Stats.Level] >= rule.Level
            && (!rule.Guild || (host.GuildStatus?.GuildId is { } guild && player.GuildStatus?.GuildId == guild))
            && (host.Party?.PartyList.Count ?? 1) < host.GameContext.Configuration.MaximumPartySize;

        public async ValueTask<bool> ApplyAsync(Player player, Request request, IList<Player> players, int maxLevel)
        {
            if (request.Op == "list")
            {
                return true;
            }

            if (!IsAvailable(player) || player.SelectedCharacter is not { } character)
            {
                return false;
            }

            var target = players.FirstOrDefault(p => !string.IsNullOrEmpty(request.Target) && p.Name == request.Target);
            if (request.Op == "join")
            {
                if (target is null || !this.CanJoin(player, target) || target.LastPartyRequester is not null || player.LastPartyRequester is not null
                    || !await target.PlayerState.TryAdvanceToAsync(PlayerState.PartyRequest).ConfigureAwait(false))
                {
                    return false;
                }

                try
                {
                    if (!await player.PlayerState.TryAdvanceToAsync(PlayerState.PartyRequest).ConfigureAwait(false))
                    {
                        return false;
                    }

                    // The joining player consents by clicking Join. The native response checks event and party rules again.
                    player.LastPartyRequester = target;
                    await new PartyResponseAction().HandleResponseAsync(player, true).ConfigureAwait(false);
                    if (player.Party is null || player.Party != target.Party)
                    {
                        return false;
                    }

                    this._rules.Remove(character);
                    _ = this.RuleFor(target);
                    return true;
                }
                finally
                {
                    if (target.PlayerState.CurrentState == PlayerState.PartyRequest)
                    {
                        await target.PlayerState.TryAdvanceToAsync(PlayerState.EnteredWorld).ConfigureAwait(false);
                    }
                }
            }

            if (!IsLeader(player))
            {
                return false;
            }

            if (request.Op == "transfer")
            {
                _ = this.RuleFor(player);
                return player.Party is { } party && target is not null && target.Party == party
                    && await party.ChangeMasterAsync(target).ConfigureAwait(false);
            }

            if (request.Op == "open" && (request.Level < 1 || request.Level > maxLevel || (request.Guild && player.GuildStatus?.GuildId is null)))
            {
                return false;
            }

            object owner = (object?)player.Party ?? character;
            this._rules.Remove(character);
            this._rules.Remove(owner);
            if (request.Op == "open")
            {
                this._rules.Add(owner, new Rule(request.Level, request.Guild));
            }

            return true;
        }
    }
}
