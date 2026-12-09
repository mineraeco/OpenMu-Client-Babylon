// <copyright file="GuildRecruitmentPacketPlugIn.cs" company="MUnique">
// Licensed under the MIT License. See LICENSE file in the project root for full license information.
// </copyright>

namespace MUnique.OpenMU.GameLogic.Modules;

using System.Runtime.InteropServices;
using System.Text.Json;
using MUnique.OpenMU.GameLogic.Attributes;
using MUnique.OpenMU.GameLogic.Gens;
using MUnique.OpenMU.GameLogic.Views.Modules;
using MUnique.OpenMU.Interfaces;
using MUnique.OpenMU.Persistence.EntityFramework;
using MUnique.OpenMU.PlugIns;
using Npgsql;

/// <summary>Directory and applications for guilds recruiting through the browser client.</summary>
[PlugIn]
[Display(Name = "Browser guild recruitment", Description = "Guild applications, approvals and leadership transfer.")]
[Guid("da40cf98-0bc2-47ff-8292-df068bd73c57")]
public sealed class GuildRecruitmentPacketPlugIn : IModulePacketPlugIn
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);
    private static readonly Lazy<string> ConnectionString = new(() => new ConfigFileDatabaseConnectionStringProvider()
        .GetConnectionSetting(typeof(GuildContext)).ConnectionString!);

    /// <inheritdoc />
    public string Key => "guild";

    /// <inheritdoc />
    public async ValueTask HandlePacketAsync(Player player, ReadOnlyMemory<byte> payload)
    {
        if (Environment.GetEnvironmentVariable("BROWSER_GUILD_RECRUITMENT") != "true" || player.GameContext is not IGameServerContext server
            || player.PlayerState.CurrentState != PlayerState.EnteredWorld || player.SelectedCharacter is not { } character || payload.Length is 0 or > 512)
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

        if (request?.Op == "seen")
        {
            await this.SendLastSeenAsync(player, character.Id, request.Id).ConfigureAwait(false);
            return;
        }

        if (request is null || request.Op is not ("list" or "open" or "close" or "apply" or "approve" or "reject" or "transfer" or "notice")
            || request.Target?.Length > 40 || request.Search?.Length > 32 || request.Notice?.Length > 120)
        {
            return;
        }

        await using var connection = new NpgsqlConnection(ConnectionString.Value);
        await connection.OpenAsync().ConfigureAwait(false);
        await using var tx = await connection.BeginTransactionAsync().ConfigureAwait(false);
        if (request.Op != "list")
        {
            // Serializes decisions from different channels, including retries after a disconnect.
            await using var gate = new NpgsqlCommand("SELECT pg_advisory_xact_lock(40938396882)", connection);
            await gate.ExecuteNonQueryAsync().ConfigureAwait(false);
        }

        await using var role = new NpgsqlCommand("""SELECT "GuildId", "Status" FROM guild."GuildMember" WHERE "Id"=@actor""", connection);
        role.Parameters.AddWithValue("actor", character.Id);
        Guid? guild = null;
        var master = false;
        await using (var roleReader = await role.ExecuteReaderAsync().ConfigureAwait(false))
        {
            if (await roleReader.ReadAsync().ConfigureAwait(false))
            {
                guild = roleReader.GetGuid(0);
                master = roleReader.GetInt32(1) == (int)GuildPosition.GuildMaster && player.GuildStatus?.Position == GuildPosition.GuildMaster;
            }
        }

        var success = request.Op == "list" || await ApplyAsync(connection, server, player, request, guild, master).ConfigureAwait(false);
        var page = Math.Clamp(request.Page, 0, 10000);
        var rows = new List<object>();
        const int pageSize = 16;
        if (guild is null || master)
        {
            var query = guild is null ? """
                SELECT g."Id", g."Name", EXISTS(SELECT FROM mu_plugins.guild_application a WHERE a.guild_id=g."Id" AND a.character_id=@actor), 0, 0
                FROM mu_plugins.guild_recruitment r JOIN guild."Guild" g ON g."Id"=r.guild_id
                WHERE r.accepting AND strpos(lower(g."Name"),lower(@search))>0 ORDER BY g."Name",g."Id"
                """ : """
                SELECT c."Id",c."Name",false,coalesce(l."Value",0)::int,coalesce(r."Value",0)::int
                FROM mu_plugins.guild_application a JOIN data."Character" c ON c."Id"=a.character_id
                LEFT JOIN data."StatAttribute" l ON l."CharacterId"=c."Id" AND l."DefinitionId"=@level
                LEFT JOIN data."StatAttribute" r ON r."CharacterId"=c."Id" AND r."DefinitionId"=@resets
                WHERE a.guild_id=@guild AND NOT EXISTS (SELECT FROM guild."GuildMember" m WHERE m."Id"=c."Id")
                ORDER BY a.created,c."Id"
                """;
            await using var cmd = new NpgsqlCommand(query + " LIMIT 17 OFFSET @offset", connection);
            cmd.Parameters.AddWithValue("offset", page * pageSize);
            cmd.Parameters.AddWithValue("actor", character.Id);
            cmd.Parameters.AddWithValue("search", request.Search ?? string.Empty);
            cmd.Parameters.AddWithValue("guild", guild.GetValueOrDefault());
            cmd.Parameters.AddWithValue("level", Stats.Level.Id);
            cmd.Parameters.AddWithValue("resets", Stats.Resets.Id);
            await using var reader = await cmd.ExecuteReaderAsync().ConfigureAwait(false);
            while (await reader.ReadAsync().ConfigureAwait(false))
            {
                rows.Add(new { id = reader.GetGuid(0), name = reader.GetString(1), pending = reader.GetBoolean(2), level = reader.GetInt32(3), resets = reader.GetInt32(4) });
            }
        }

        await using var subscription = new NpgsqlCommand("SELECT accepting FROM mu_plugins.guild_recruitment WHERE guild_id=@guild", connection);
        subscription.Parameters.AddWithValue("guild", guild.GetValueOrDefault());
        var accepting = master && await subscription.ExecuteScalarAsync().ConfigureAwait(false) is true;
        await using var readNotice = new NpgsqlCommand("""SELECT "Notice" FROM guild."Guild" WHERE "Id"=@guild""", connection);
        readNotice.Parameters.AddWithValue("guild", guild.GetValueOrDefault());
        var notice = await readNotice.ExecuteScalarAsync().ConfigureAwait(false) as string ?? string.Empty;
        await tx.CommitAsync().ConfigureAwait(false);
        var result = JsonSerializer.SerializeToUtf8Bytes(new { request.Id, success, accepting, notice, more = rows.Count > pageSize, rows = rows.Take(pageSize) }, Json);
        await player.InvokeViewPlugInAsync<IModulePacketViewPlugIn>(v => v.SendModulePacketAsync(this.Key, result)).ConfigureAwait(false);
    }

    /// <summary>
    /// Sends how long ago each member of the actor's guild was last seen in the game, in seconds, by character name.
    /// The game counts the account: it's seen when any of its characters enters or leaves the game.
    /// </summary>
    private async ValueTask SendLastSeenAsync(Player player, Guid actor, int requestId)
    {
        var seen = new Dictionary<string, long>();
        await using (var connection = new NpgsqlConnection(ConnectionString.Value))
        {
            await connection.OpenAsync().ConfigureAwait(false);
            await using var cmd = new NpgsqlCommand("""
                SELECT c."Name", GREATEST(0, EXTRACT(EPOCH FROM (now() - a."LastSeenDate")))::bigint
                FROM guild."GuildMember" m
                JOIN data."Character" c ON c."Id"=m."Id"
                JOIN data."Account" a ON a."Id"=c."AccountId"
                WHERE m."GuildId"=(SELECT "GuildId" FROM guild."GuildMember" WHERE "Id"=@actor)
                """, connection);
            cmd.Parameters.AddWithValue("actor", actor);
            await using var reader = await cmd.ExecuteReaderAsync().ConfigureAwait(false);
            while (await reader.ReadAsync().ConfigureAwait(false))
            {
                seen[reader.GetString(0)] = reader.GetInt64(1);
            }
        }

        var result = JsonSerializer.SerializeToUtf8Bytes(new { id = requestId, seen }, Json);
        await player.InvokeViewPlugInAsync<IModulePacketViewPlugIn>(v => v.SendModulePacketAsync(this.Key, result)).ConfigureAwait(false);
    }

    private static async ValueTask<bool> ApplyAsync(NpgsqlConnection db, IGameServerContext server, Player player, Request request, Guid? guild, bool master)
    {
        Guid.TryParse(request.Target, out var target);
        if (request.Op == "apply" && guild is null && player.Level >= 6)
        {
            await using var apply = new NpgsqlCommand("""
                INSERT INTO mu_plugins.guild_application (guild_id,character_id)
                SELECT guild_id,@actor FROM mu_plugins.guild_recruitment WHERE guild_id=@target AND accepting
                  AND NOT EXISTS (SELECT FROM guild."GuildMember" WHERE "Id"=@actor)
                ON CONFLICT DO NOTHING
                """, db);
            apply.Parameters.AddWithValue("actor", player.SelectedCharacter!.Id);
            apply.Parameters.AddWithValue("target", target);
            return await apply.ExecuteNonQueryAsync().ConfigureAwait(false) == 1;
        }

        if (!master || guild is null || player.GuildStatus is not { } status)
        {
            return false;
        }

        if (request.Op == "transfer")
        {
            return request.Target is { Length: > 0 and <= 10 } name
                && await server.GuildServer.TransferLeadershipAsync(status.GuildId, name, player.SelectedCharacter!.Id).ConfigureAwait(false);
        }

        // Hold the master row while deciding. A concurrent leadership transfer must finish first or wait.
        await using var verify = new NpgsqlCommand("""SELECT 1 FROM guild."GuildMember" WHERE "Id"=@id AND "GuildId"=@guild AND "Status"=@role FOR SHARE""", db);
        verify.Parameters.AddWithValue("id", player.SelectedCharacter!.Id);
        verify.Parameters.AddWithValue("guild", guild.Value);
        verify.Parameters.AddWithValue("role", (int)GuildPosition.GuildMaster);
        if (await verify.ExecuteScalarAsync().ConfigureAwait(false) is null)
        {
            return false;
        }

        if (request.Op == "notice" && request.Notice is { } notice && !notice.Any(char.IsControl))
        {
            await using var update = new NpgsqlCommand("""UPDATE guild."Guild" SET "Notice"=@notice WHERE "Id"=@guild""", db);
            update.Parameters.AddWithValue("notice", notice.Trim());
            update.Parameters.AddWithValue("guild", guild.Value);
            return await update.ExecuteNonQueryAsync().ConfigureAwait(false) == 1;
        }

        if (request.Op is "open" or "close")
        {
            await using var update = new NpgsqlCommand("""
                INSERT INTO mu_plugins.guild_recruitment(guild_id,accepting) VALUES (@guild,@accepting)
                ON CONFLICT (guild_id) DO UPDATE SET accepting=excluded.accepting
                """, db);
            update.Parameters.AddWithValue("guild", guild.Value);
            update.Parameters.AddWithValue("accepting", request.Op == "open");
            return await update.ExecuteNonQueryAsync().ConfigureAwait(false) == 1;
        }

        if (request.Op == "reject")
        {
            await using var reject = new NpgsqlCommand("DELETE FROM mu_plugins.guild_application WHERE guild_id=@guild AND character_id=@target", db);
            reject.Parameters.AddWithValue("guild", guild.Value);
            reject.Parameters.AddWithValue("target", target);
            return await reject.ExecuteNonQueryAsync().ConfigureAwait(false) == 1;
        }

        if (request.Op != "approve") return false;
        await using var candidate = new NpgsqlCommand("""
            SELECT c."Name" FROM mu_plugins.guild_application a JOIN data."Character" c ON c."Id"=a.character_id
            JOIN data."StatAttribute" l ON l."CharacterId"=c."Id" AND l."DefinitionId"=@level AND l."Value">=6
            WHERE a.guild_id=@guild AND a.character_id=@target
              AND NOT EXISTS (SELECT FROM guild."GuildMember" WHERE "Id"=@target)
              AND (NOT @requiresGens OR EXISTS (SELECT FROM data."GensMember" p JOIN data."GensMember" m ON m."Gens"=p."Gens"
                       WHERE p."CharacterId"=@target AND m."CharacterId"=@actor AND p."LeftAt" IS NULL AND m."LeftAt" IS NULL))
            """, db);
        candidate.Parameters.AddWithValue("guild", guild.Value);
        candidate.Parameters.AddWithValue("target", target);
        candidate.Parameters.AddWithValue("actor", player.SelectedCharacter.Id);
        candidate.Parameters.AddWithValue("level", Stats.Level.Id);
        candidate.Parameters.AddWithValue("requiresGens", GensFeaturePlugIn.GetConfiguration(server)?.GuildRequiresGens == true);
        if (await candidate.ExecuteScalarAsync().ConfigureAwait(false) is not string applicant) return false;
        var members = await server.GuildServer.GetGuildListAsync(status.GuildId).ConfigureAwait(false);
        if (members.Count >= player.Attributes![Stats.MaximumGuildSize]) return false;
        var channel = server.GetPlayerByCharacterName(applicant) is not null ? server.Id : await server.FriendServer.GetOnlineServerIdAsync(applicant).ConfigureAwait(false);
        await server.GuildServer.CreateGuildMemberAsync(status.GuildId, target, applicant, GuildPosition.NormalMember, channel ?? byte.MaxValue).ConfigureAwait(false);
        await using var joined = new NpgsqlCommand("""SELECT 1 FROM guild."GuildMember" WHERE "GuildId"=@guild AND "Id"=@target""", db);
        joined.Parameters.AddWithValue("guild", guild.Value);
        joined.Parameters.AddWithValue("target", target);
        return await joined.ExecuteScalarAsync().ConfigureAwait(false) is not null;
    }

    private sealed record Request(int Id, string Op, string? Target, string? Search, int Page, string? Notice);
}
