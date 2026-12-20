// <copyright file="MossCasinoRecords.cs" company="MUnique">
// Licensed under the MIT License. See LICENSE file in the project root for full license information.
// </copyright>

namespace MUnique.OpenMU.GameLogic.Hunting.Casino;

using Npgsql;

/// <summary>The spins in the database (`mu_plugins.casino_spin`): the cost and a WCoin prize go to the account in one step.</summary>
internal static class MossCasinoRecords
{
    /// <summary>Saves the spin, takes its cost and gives its WCoin as pending coin grants.</summary>
    /// <returns>True, when it was saved.</returns>
    public static async ValueTask<bool> SpinAsync(Guid character, int cost, int wcoin, string prize)
    {
        await using var db = new NpgsqlConnection(PlaytimeRewardsPlugIn.ConnectionString.Value);
        await db.OpenAsync().ConfigureAwait(false);
        await using var cmd = new NpgsqlCommand("SELECT mu_plugins.casino_spin(@actor,@cost,@wcoin,@prize)", db);
        cmd.Parameters.AddWithValue("actor", character);
        cmd.Parameters.AddWithValue("cost", cost);
        cmd.Parameters.AddWithValue("wcoin", wcoin);
        cmd.Parameters.AddWithValue("prize", prize);
        return await cmd.ExecuteScalarAsync().ConfigureAwait(false) is true;
    }
}
