// <copyright file="WorldEventsPacketPlugIn.cs" company="MUnique">
// Licensed under the MIT License. See LICENSE file in the project root for full license information.
// </copyright>

namespace MUnique.OpenMU.GameLogic.Modules;

using System.Buffers.Binary;
using System.Runtime.CompilerServices;
using System.Runtime.InteropServices;
using System.Text.Json;
using MUnique.OpenMU.GameLogic.PlugIns.PeriodicTasks;
using MUnique.OpenMU.GameLogic.Views.Modules;
using MUnique.OpenMU.PlugIns;

/// <summary>Serves read-only event snapshots over the browser's in-game module channel.</summary>
[PlugIn]
[Display(Name = "Browser world event schedule", Description = "Reports live activities and their next starts to players on the channel.")]
[Guid("703a5666-ac5b-433a-8fb8-06f33a4496dc")]
public sealed class WorldEventsPacketPlugIn : IModulePacketPlugIn
{
    private readonly ConditionalWeakTable<IGameContext, ChannelCache> _channels = new();

    /// <inheritdoc />
    public string Key => "events";

    /// <inheritdoc />
    public async ValueTask HandlePacketAsync(Player player, ReadOnlyMemory<byte> payload)
    {
        var includeClockOffset = payload.Length == 5 && payload.Span[4] == 1;
        if ((!includeClockOffset && payload.Length != sizeof(uint)) || player.SelectedCharacter is null)
        {
            return;
        }

        var now = DateTime.UtcNow;
        var cache = this._channels.GetOrCreateValue(player.GameContext);
        byte[] body;
        await cache.Gate.WaitAsync().ConfigureAwait(false);
        try
        {
            // Names for known events are localized by the browser. Cache the invariant fallback per channel.
            if (cache.Body is null || now >= cache.ExpiresUtc)
            {
                var rows = WorldEventSchedule.Get(player.GameContext, now, System.Globalization.CultureInfo.InvariantCulture).ToList();
                await AddKundunAsync(rows, player.GameContext, 24, 161, 1).ConfigureAwait(false);
                await AddKundunAsync(rows, player.GameContext, 25, 181, 2).ConfigureAwait(false);
                await AddKundunAsync(rows, player.GameContext, 26, 189, 3).ConfigureAwait(false);
                await AddKundunAsync(rows, player.GameContext, 27, 197, 4).ConfigureAwait(false);
                await AddKundunAsync(rows, player.GameContext, 28, 267, 5).ConfigureAwait(false);
                await AddKundunAsync(rows, player.GameContext, 29, 338, 6).ConfigureAwait(false);
                await AddKundunAsync(rows, player.GameContext, 36, 275, 7).ConfigureAwait(false);
                await AddBossAsync(rows, player.GameContext, 31, 295, "Erohim", "Erohim · Land of Trials").ConfigureAwait(false);
                await AddBossAsync(rows, player.GameContext, 56, 561, "Medusa", "Medusa · Swamp of Calmness").ConfigureAwait(false);
                cache.Body = JsonSerializer.SerializeToUtf8Bytes(rows.Select(row => new
                {
                    id = row.Key,
                    name = row.Name,
                    phase = row.Phase.ToString(),
                    start = row.NextStartUtc.HasValue ? new DateTimeOffset(row.NextStartUtc.Value).ToUnixTimeMilliseconds() : (long?)null,
                    channel = row.Channel,
                    fixedSchedule = row.FixedSchedule,
                    eggs = row.Eggs,
                }));
                cache.ExpiresUtc = now.AddSeconds(1);
            }

            body = cache.Body;
        }

        finally
        {
            cache.Gate.Release();
        }

        var headerSize = includeClockOffset ? 14 : 12;
        var reply = new byte[headerSize + body.Length];
        payload[..sizeof(uint)].CopyTo(reply);
        BinaryPrimitives.WriteInt64LittleEndian(reply.AsSpan(4), new DateTimeOffset(now).ToUnixTimeMilliseconds());
        if (includeClockOffset)
        {
            var offset = player.GameContext.ServerTimeZone.GetUtcOffset(now);
            BinaryPrimitives.WriteInt16LittleEndian(reply.AsSpan(12), (short)offset.TotalMinutes);
        }

        body.CopyTo(reply, headerSize);
        await player.InvokeViewPlugInAsync<IModulePacketViewPlugIn>(view => view.SendModulePacketAsync(this.Key, reply)).ConfigureAwait(false);
    }

    private static ValueTask AddKundunAsync(List<WorldEventEntry> rows, IGameContext context, ushort mapId, short monsterNumber, int floor)
        => AddBossAsync(rows, context, mapId, monsterNumber, $"Kundun{floor}", $"Kundun · Kalima {floor}");

    private static async ValueTask AddBossAsync(List<WorldEventEntry> rows, IGameContext context, ushort mapId, short monsterNumber, string key, string name)
    {
        var map = await context.GetMapAsync(mapId).ConfigureAwait(false);
        if (map?.FindMonster(monsterNumber) is { } boss)
        {
            rows.Add(new WorldEventEntry(key, name, boss.IsAlive ? WorldEventPhase.Active : WorldEventPhase.Scheduled, boss.NextRespawnUtc));
        }
    }

    private sealed class ChannelCache
    {
        public SemaphoreSlim Gate { get; } = new(1, 1);

        public byte[]? Body { get; set; }

        public DateTime ExpiresUtc { get; set; }
    }
}
