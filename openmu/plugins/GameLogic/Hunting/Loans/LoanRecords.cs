// <copyright file="LoanRecords.cs" company="MUnique">
// Licensed under the MIT License. See LICENSE file in the project root for full license information.
// </copyright>

namespace MUnique.OpenMU.GameLogic.Hunting.Loans;

using Npgsql;

/// <summary>A loan of the account: what it lent, what is owed and paid back, until when, and the refund.</summary>
internal sealed record Loan(Guid Id, int Coins, int Cents, int Owed, int Paid, DateTime CreatedAt, DateTime DueAt, DateTime? RepaidAt, string RefundState, int? RefundCents, int? Returned);

/// <summary>A loan whose time ran out, with the WCoin given back of what was paid of it.</summary>
internal sealed record ExpiredLoan(Guid Id, Guid Account, int Coins, int Returned);

/// <summary>A loan which was paid and not yet told to its account.</summary>
internal sealed record NewLoan(Guid Id, Guid Account, int Coins);

/// <summary>The loans in the database (`mu_plugins.wcoin_loan`, mekkamu-loan.sql).</summary>
internal static class LoanRecords
{
    /// <summary>What the database answers to a payment.</summary>
    public enum PayResult
    {
        /// <summary>The part was saved and its WCoin taken.</summary>
        Paid = 0,

        /// <summary>The loan is not the account's.</summary>
        NotFound = 1,

        /// <summary>The time to pay back is over.</summary>
        Expired = 2,

        /// <summary>The loan is paid back already.</summary>
        Repaid = 3,

        /// <summary>The amount is not between 1 and what is left.</summary>
        Amount = 4,
    }

    /// <summary>The account's last loans, newest first.</summary>
    public static async ValueTask<List<Loan>> LoansAsync(Guid account, int count)
    {
        await using var db = await OpenAsync().ConfigureAwait(false);
        await using var cmd = new NpgsqlCommand(
            "SELECT id, coins, cents, owed, paid, created_at, due_at, repaid_at, refund_state, refund_cents, returned FROM mu_plugins.wcoin_loan WHERE account_id=@account ORDER BY created_at DESC LIMIT @count", db);
        cmd.Parameters.AddWithValue("account", account);
        cmd.Parameters.AddWithValue("count", count);
        var loans = new List<Loan>();
        await using var reader = await cmd.ExecuteReaderAsync().ConfigureAwait(false);
        while (await reader.ReadAsync().ConfigureAwait(false))
        {
            loans.Add(new Loan(
                reader.GetGuid(0), reader.GetInt32(1), reader.GetInt32(2), reader.GetInt32(3), reader.GetInt32(4),
                reader.GetDateTime(5), reader.GetDateTime(6), reader.IsDBNull(7) ? null : reader.GetDateTime(7), reader.GetString(8), reader.IsDBNull(9) ? null : reader.GetInt32(9), reader.IsDBNull(10) ? null : reader.GetInt32(10)));
        }

        return loans;
    }

    /// <summary>Pays back part of a loan and takes its WCoin as a pending coin grant.</summary>
    public static async ValueTask<PayResult> PayAsync(Guid character, Guid loan, int amount)
    {
        await using var db = await OpenAsync().ConfigureAwait(false);
        await using var cmd = new NpgsqlCommand("SELECT mu_plugins.loan_pay(@actor,@loan,@amount)", db);
        cmd.Parameters.AddWithValue("actor", character);
        cmd.Parameters.AddWithValue("loan", loan);
        cmd.Parameters.AddWithValue("amount", amount);
        return (PayResult)Convert.ToInt32(await cmd.ExecuteScalarAsync().ConfigureAwait(false));
    }

    /// <summary>The paid loans of these accounts not yet told to them.</summary>
    public static async ValueTask<List<NewLoan>> NewLoansAsync(Guid[] accounts)
    {
        await using var db = await OpenAsync().ConfigureAwait(false);
        await using var cmd = new NpgsqlCommand("SELECT id, account_id, coins FROM mu_plugins.wcoin_loan WHERE NOT announced AND account_id = ANY(@accounts) ORDER BY created_at", db);
        cmd.Parameters.AddWithValue("accounts", accounts);
        var loans = new List<NewLoan>();
        await using var reader = await cmd.ExecuteReaderAsync().ConfigureAwait(false);
        while (await reader.ReadAsync().ConfigureAwait(false))
        {
            loans.Add(new NewLoan(reader.GetGuid(0), reader.GetGuid(1), reader.GetInt32(2)));
        }

        return loans;
    }

    /// <summary>Settles the loans whose time ran out: what was paid of them, less the interest's share, goes back as coin grants.</summary>
    public static async ValueTask<List<ExpiredLoan>> ExpireAsync()
    {
        await using var db = await OpenAsync().ConfigureAwait(false);
        await using var cmd = new NpgsqlCommand("SELECT id, account_id, coins, returned FROM mu_plugins.loan_expire()", db);
        var loans = new List<ExpiredLoan>();
        await using var reader = await cmd.ExecuteReaderAsync().ConfigureAwait(false);
        while (await reader.ReadAsync().ConfigureAwait(false))
        {
            loans.Add(new ExpiredLoan(reader.GetGuid(0), reader.GetGuid(1), reader.GetInt32(2), reader.GetInt32(3)));
        }

        return loans;
    }

    /// <summary>Marks a loan as told to its account.</summary>
    public static async ValueTask AnnouncedAsync(Guid loan)
    {
        await using var db = await OpenAsync().ConfigureAwait(false);
        await using var cmd = new NpgsqlCommand("UPDATE mu_plugins.wcoin_loan SET announced=true WHERE id=@loan", db);
        cmd.Parameters.AddWithValue("loan", loan);
        await cmd.ExecuteNonQueryAsync().ConfigureAwait(false);
    }

    private static async ValueTask<NpgsqlConnection> OpenAsync()
    {
        var db = new NpgsqlConnection(PlaytimeRewardsPlugIn.ConnectionString.Value);
        await db.OpenAsync().ConfigureAwait(false);
        return db;
    }
}
