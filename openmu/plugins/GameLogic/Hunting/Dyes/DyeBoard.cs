// <copyright file="DyeBoard.cs" company="MUnique">
// Licensed under the MIT License. See LICENSE file in the project root for full license information.
// </copyright>

namespace MUnique.OpenMU.GameLogic.Hunting.Dyes;

using System.Collections.Concurrent;
using System.Text.Json;
using MUnique.OpenMU.GameLogic.Views.Modules;
using MUnique.OpenMU.Persistence;
using Npgsql;

/// <summary>
/// MekkaMU: the dyes of wings, capes and armour (owner, 21 December 2026). A colour bought in the WCoin shop is the account's
/// for good (`mu_plugins.dye_owned`); each character picks the colour of its wings and cape, and apart from them the colour
/// of its armour (`mu_plugins.dye_choice`),
/// which every client paints. Colours: 1 red, 2 blue, 3 gold, 4 purple (not sold), 5 green, 6 pink, 7 white, 8 black; 0 is none.
/// </summary>
internal static class DyeBoard
{
    /// <summary>The highest colour.</summary>
    public const int Colours = 8;

    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);

    // The choices by character name, all of them, read once: the table is small and only this server writes it.
    private static ConcurrentDictionary<string, DyeChoice>? choices;
    private static readonly SemaphoreSlim Loading = new(1, 1);

    /// <summary>The colours of the named characters which wear one, as [wing, cape, armour, weapon].</summary>
    public static async ValueTask<Dictionary<string, int[]>> DyesOfAsync(IEnumerable<string> names)
    {
        var all = await ChoicesAsync().ConfigureAwait(false);
        var result = new Dictionary<string, int[]>();
        foreach (var name in names)
        {
            if (all.TryGetValue(name, out var choice) && (choice.Wing > 0 || choice.Cape > 0 || choice.Armor > 0 || choice.Weapon > 0))
            {
                result[name] = [choice.Wing, choice.Cape, choice.Armor, choice.Weapon];
            }
        }

        return result;
    }

    /// <summary>The wardrobe of the hero: the account's colours and the character's choice.</summary>
    public static async ValueTask<object> StateAsync(Player player)
    {
        var owned = player.Account is { } account ? await OwnedAsync(account.GetId()).ConfigureAwait(false) : [];
        var all = await ChoicesAsync().ConfigureAwait(false);
        DyeChoice choice = player.SelectedCharacter is { } character && all.TryGetValue(character.Name, out var c) ? c : default;
        return new { owned, wing = choice.Wing, cape = choice.Cape, armor = choice.Armor, weapon = choice.Weapon };
    }

    /// <summary>Puts a colour on the wings, the cape, the armour or the weapons of the hero (0 takes it off); everyone online hears it.</summary>
    /// <returns>Why it was refused (null when it went through) and the wardrobe after it.</returns>
    public static async ValueTask<object> ChooseAsync(Player player, string? part, int colour)
    {
        if (player.SelectedCharacter is not { } character || player.Account is not { } account)
        {
            return new { refusal = "failed" };
        }

        if ((part is not ("wing" or "cape" or "all" or "armor" or "weapon")) || colour < 0 || colour > Colours)
        {
            return new { refusal = "failed", dyes = await StateAsync(player).ConfigureAwait(false) };
        }

        if (colour > 0 && !(await OwnedAsync(account.GetId()).ConfigureAwait(false)).Contains(colour))
        {
            return new { refusal = "locked", dyes = await StateAsync(player).ConfigureAwait(false) };
        }

        var all = await ChoicesAsync().ConfigureAwait(false);
        DyeChoice before = all.TryGetValue(character.Name, out var c) ? c : default;
        // The wardrobe puts one colour on the wings and the cape ("all", owner, 21 December 2026).
        var after = part switch
        {
            "wing" => before with { Wing = colour },
            "cape" => before with { Cape = colour },
            "armor" => before with { Armor = colour },
            "weapon" => before with { Weapon = colour },
            _ => before with { Wing = colour, Cape = colour },
        };
        await using (var db = await OpenAsync().ConfigureAwait(false))
        {
            await using var cmd = new NpgsqlCommand(
                """
                INSERT INTO mu_plugins.dye_choice (character_id, wing, cape, armor, weapon) VALUES (@character, @wing, @cape, @armor, @weapon)
                ON CONFLICT (character_id) DO UPDATE SET wing=excluded.wing, cape=excluded.cape, armor=excluded.armor, weapon=excluded.weapon
                """, db);
            cmd.Parameters.AddWithValue("character", character.Id);
            cmd.Parameters.AddWithValue("wing", (short)after.Wing);
            cmd.Parameters.AddWithValue("cape", (short)after.Cape);
            cmd.Parameters.AddWithValue("armor", (short)after.Armor);
            cmd.Parameters.AddWithValue("weapon", (short)after.Weapon);
            await cmd.ExecuteNonQueryAsync().ConfigureAwait(false);
        }

        all[character.Name] = after;
        var payload = JsonSerializer.SerializeToUtf8Bytes(new { dyeChanged = new { name = character.Name, wing = after.Wing, cape = after.Cape, armor = after.Armor, weapon = after.Weapon } }, Json);
        await player.GameContext.ForEachPlayerAsync(other =>
            other.InvokeViewPlugInAsync<IModulePacketViewPlugIn>(view => view.SendModulePacketAsync("hero", payload)).AsTask()).ConfigureAwait(false);
        return new { refusal = (string?)null, dyes = await StateAsync(player).ConfigureAwait(false) };
    }

    /// <summary>Takes back a colour given by a purchase which could not be saved.</summary>
    public static void Lock(Guid account, int colour)
    {
        using var db = new NpgsqlConnection(PlaytimeRewardsPlugIn.ConnectionString.Value);
        db.Open();
        using var cmd = new NpgsqlCommand("DELETE FROM mu_plugins.dye_owned WHERE account_id=@account AND dye=@dye", db);
        cmd.Parameters.AddWithValue("account", account);
        cmd.Parameters.AddWithValue("dye", (short)colour);
        cmd.ExecuteNonQuery();
    }

    /// <summary>Gives the account a colour for good; false when it had it already.</summary>
    public static async ValueTask<bool> UnlockAsync(Guid account, int colour)
    {
        await using var db = await OpenAsync().ConfigureAwait(false);
        await using var cmd = new NpgsqlCommand(
            "INSERT INTO mu_plugins.dye_owned (account_id, dye) VALUES (@account, @dye) ON CONFLICT DO NOTHING", db);
        cmd.Parameters.AddWithValue("account", account);
        cmd.Parameters.AddWithValue("dye", (short)colour);
        return await cmd.ExecuteNonQueryAsync().ConfigureAwait(false) == 1;
    }

    /// <summary>The colours the account bought.</summary>
    public static async ValueTask<List<int>> OwnedAsync(Guid account)
    {
        await using var db = await OpenAsync().ConfigureAwait(false);
        await using var cmd = new NpgsqlCommand("SELECT dye FROM mu_plugins.dye_owned WHERE account_id=@account ORDER BY dye", db);
        cmd.Parameters.AddWithValue("account", account);
        var owned = new List<int>();
        await using var reader = await cmd.ExecuteReaderAsync().ConfigureAwait(false);
        while (await reader.ReadAsync().ConfigureAwait(false))
        {
            owned.Add(reader.GetInt16(0));
        }

        return owned;
    }

    private static async ValueTask<ConcurrentDictionary<string, DyeChoice>> ChoicesAsync()
    {
        if (choices is { } loaded)
        {
            return loaded;
        }

        await Loading.WaitAsync().ConfigureAwait(false);
        try
        {
            if (choices is { } again)
            {
                return again;
            }

            var all = new ConcurrentDictionary<string, DyeChoice>();
            await using var db = await OpenAsync().ConfigureAwait(false);
            await using var cmd = new NpgsqlCommand(
                """SELECT c."Name", d.wing, d.cape, d.armor, d.weapon FROM mu_plugins.dye_choice d JOIN data."Character" c ON c."Id"=d.character_id""", db);
            await using var reader = await cmd.ExecuteReaderAsync().ConfigureAwait(false);
            while (await reader.ReadAsync().ConfigureAwait(false))
            {
                all[reader.GetString(0)] = new DyeChoice(reader.GetInt16(1), reader.GetInt16(2), reader.GetInt16(3), reader.GetInt16(4));
            }

            choices = all;
            return all;
        }
        finally
        {
            Loading.Release();
        }
    }

    private static async ValueTask<NpgsqlConnection> OpenAsync()
    {
        var db = new NpgsqlConnection(PlaytimeRewardsPlugIn.ConnectionString.Value);
        await db.OpenAsync().ConfigureAwait(false);
        return db;
    }

    /// <summary>The colours a character wears on each part, 0 for the part's own.</summary>
    private readonly record struct DyeChoice(int Wing, int Cape, int Armor, int Weapon);
}
