// <copyright file="LoanSettings.cs" company="MUnique">
// Licensed under the MIT License. See LICENSE file in the project root for full license information.
// </copyright>

namespace MUnique.OpenMU.GameLogic.Hunting.Loans;

/// <summary>The rules of the WCoin loans, editable on the plugin in the admin panel.</summary>
/// <remarks>
/// The owner's of 21 December 2026: a WCoin costs R$ 0,01 and a loan starts at 500 WCoin. Who pays back the WCoin plus
/// 20% within 168 hours gets the payment refunded; otherwise the money stays with the server. The marketplace reads the
/// same rules for the checkout and the database for the terms of a new loan (mekkamu-loan.sql), so a change here
/// applies to the loans bought after it.
/// </remarks>
public sealed class LoanSettings
{
    /// <summary>Gets or sets the NPC who lends: Zyro, the Emissário do Clã Bancário.</summary>
    public short NpcNumber { get; set; } = 568;

    /// <summary>Gets or sets the price of one WCoin, in centavos.</summary>
    public int CentsPerCoin { get; set; } = 1;

    /// <summary>Gets or sets the smallest loan, in WCoin.</summary>
    public int MinimumCoins { get; set; } = 500;

    /// <summary>Gets or sets the biggest loan, in WCoin.</summary>
    public int MaximumCoins { get; set; } = 100_000;

    /// <summary>Gets or sets the interest, in percent of the loan, which is paid back on top of it.</summary>
    public int InterestPercent { get; set; } = 20;

    /// <summary>Gets or sets the hours from the payment within which the loan must be paid back for the refund.</summary>
    public int RepayHours { get; set; } = 168;

    /// <summary>Gets or sets how many loans the window lists, newest first.</summary>
    public int LoansShown { get; set; } = 10;
}
