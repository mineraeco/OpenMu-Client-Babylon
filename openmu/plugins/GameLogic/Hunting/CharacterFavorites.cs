// <copyright file="CharacterFavorites.cs" company="MUnique">
// Licensed under the MIT License. See LICENSE file in the project root for full license information.
// </copyright>

namespace MUnique.OpenMU.GameLogic.Hunting;

using MUnique.OpenMU.Persistence;
using MUnique.OpenMU.Persistence.EntityFramework;
using Npgsql;

/// <summary>
/// The starred rows of the web client's Spots menu and Move window, per character, in a table of our own,
/// <c>mu_plugins.character_favorite</c>. A row goes with its character.
/// </summary>
internal static class CharacterFavorites
{
    /// <summary>The rows one character keeps per kind; starring more is refused.</summary>
    private const int MaximumPerKind = 60;

    /// <summary>The longest key: a spot is "map/x/y", a Move entry its index.</summary>
    private const int MaximumKeyLength = 24;

    private const string CreateSql = """
        CREATE SCHEMA IF NOT EXISTS mu_plugins;
        CREATE TABLE IF NOT EXISTS mu_plugins.character_favorite (
            character_id uuid NOT NULL REFERENCES data."Character" ("Id") ON DELETE CASCADE,
            kind text NOT NULL CHECK (kind IN ('spot', 'warp')),
            key text NOT NULL,
            added_at timestamptz NOT NULL DEFAULT clock_timestamp(),
            PRIMARY KEY (character_id, kind, key));
        """;

    private static readonly object Sync = new();

    private static readonly Lazy<string> ConnectionString = new(() =>
        new ConfigFileDatabaseConnectionStringProvider().GetConnectionSetting(typeof(EntityDataContext)).ConnectionString
        ?? throw new InvalidOperationException("OpenMU has no admin connection string."));

    private static Task? created;

    /// <summary>Whether <paramref name="kind"/> is one of the lists.</summary>
    public static bool IsKind(string? kind) => kind is "spot" or "warp";

    /// <summary>The character's starred keys by kind, in the order they were starred.</summary>
    public static async ValueTask<Dictionary<string, List<string>>> ListAsync(Guid character)
    {
        await EnsureCreatedAsync().ConfigureAwait(false);
        await using var db = new NpgsqlConnection(ConnectionString.Value);
        await db.OpenAsync().ConfigureAwait(false);
        await using var cmd = new NpgsqlCommand("SELECT kind, key FROM mu_plugins.character_favorite WHERE character_id = @character ORDER BY added_at", db);
        cmd.Parameters.AddWithValue("character", character);
        var result = new Dictionary<string, List<string>> { ["spot"] = [], ["warp"] = [] };
        await using var reader = await cmd.ExecuteReaderAsync().ConfigureAwait(false);
        while (await reader.ReadAsync().ConfigureAwait(false))
        {
            result[reader.GetString(0)].Add(reader.GetString(1));
        }

        return result;
    }

    /// <summary>Stars or unstars one key; a key that is too long, or one over the limit, is ignored.</summary>
    public static async ValueTask SetAsync(Guid character, string kind, string? key, bool on)
    {
        if (!IsKind(kind) || string.IsNullOrEmpty(key) || key.Length > MaximumKeyLength)
        {
            return;
        }

        await EnsureCreatedAsync().ConfigureAwait(false);
        await using var db = new NpgsqlConnection(ConnectionString.Value);
        await db.OpenAsync().ConfigureAwait(false);
        await using var cmd = new NpgsqlCommand(
            on
                ? """
                  INSERT INTO mu_plugins.character_favorite (character_id, kind, key)
                  SELECT @character, @kind, @key
                  WHERE (SELECT count(*) FROM mu_plugins.character_favorite WHERE character_id = @character AND kind = @kind) < @limit
                  ON CONFLICT DO NOTHING
                  """
                : "DELETE FROM mu_plugins.character_favorite WHERE character_id = @character AND kind = @kind AND key = @key",
            db);
        cmd.Parameters.AddWithValue("character", character);
        cmd.Parameters.AddWithValue("kind", kind);
        cmd.Parameters.AddWithValue("key", key);
        cmd.Parameters.AddWithValue("limit", (long)MaximumPerKind);
        await cmd.ExecuteNonQueryAsync().ConfigureAwait(false);
    }

    /// <summary>Creates the table when it is missing; once per process, again after a failure.</summary>
    private static Task EnsureCreatedAsync()
    {
        lock (Sync)
        {
            if (created is null || created.IsFaulted || created.IsCanceled)
            {
                created = CreateAsync();
            }

            return created;
        }
    }

    private static async Task CreateAsync()
    {
        await using var db = new NpgsqlConnection(ConnectionString.Value);
        await db.OpenAsync().ConfigureAwait(false);
        await using var cmd = new NpgsqlCommand(CreateSql, db);
        await cmd.ExecuteNonQueryAsync().ConfigureAwait(false);
    }
}
