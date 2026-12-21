// <copyright file="LoanPlugIn.cs" company="MUnique">
// Licensed under the MIT License. See LICENSE file in the project root for full license information.
// </copyright>

namespace MUnique.OpenMU.GameLogic.Hunting.Loans;

using System.Runtime.CompilerServices;
using System.Runtime.InteropServices;
using System.Text.Json;
using Microsoft.Extensions.Logging;
using MUnique.OpenMU.GameLogic.CashShop;
using MUnique.OpenMU.GameLogic.NPC;
using MUnique.OpenMU.GameLogic.PlugIns;
using MUnique.OpenMU.GameLogic.PlugIns.PeriodicTasks;
using MUnique.OpenMU.GameLogic.Views.Modules;
using MUnique.OpenMU.Persistence;
using MUnique.OpenMU.PlugIns;

/// <summary>
/// The WCoin loans of the Clã Bancário: the Emissário (Zyro) shows the account's loans, takes payments back in WCoin, in
/// as many parts as wanted, and opens the checkout of a new loan in the client (the marketplace sells it). A loan paid
/// back in time gets its payment refunded by the marketplace.
/// </summary>
[PlugIn]
[Guid("57d728a3-e0e7-499c-9689-4f05a71d7bbf")]
[Display(Name = "MekkaMU WCoin loans", Description = "The Emissário do Clã Bancário lends WCoin bought with real money; who pays it back with interest in time gets the payment refunded.")]
public sealed class LoanPlugIn : IPlayerTalkToNpcPlugIn, IPeriodicTaskPlugIn, ISupportCustomConfiguration<LoanSettings>, ISupportDefaultCustomConfiguration
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);

    // One payment at a time per player: the balance is checked before the coins are taken.
    private static readonly ConditionalWeakTable<Player, SemaphoreSlim> Paying = new();

    // The window and the payments read the rules of the plugin, which only the plugin manager creates.
    private static LoanSettings rules = new();

    private readonly PerServerSchedule _schedule = new();

    public LoanSettings? Configuration
    {
        get => rules;
        set => rules = value ?? new LoanSettings();
    }

    public object CreateDefaultConfig() => new LoanSettings();

    public void ForceStart() => this._schedule.ForceStart();

    public async ValueTask PlayerTalksToNpcAsync(Player player, NonPlayerCharacter npc, NpcTalkEventArgs eventArgs)
    {
        if (npc.Definition.Number != rules.NpcNumber || player.Account is null)
        {
            return;
        }

        eventArgs.HasBeenHandled = true;
        eventArgs.LeavesDialogOpen = true;

        // A loan paid since the last look reaches the balance before the window shows it.
        await player.ApplyPendingCashShopCoinGrantsAsync().ConfigureAwait(false);
        var payload = JsonSerializer.SerializeToUtf8Bytes(new { loans = await StateAsync(player).ConfigureAwait(false) }, Json);
        await player.InvokeViewPlugInAsync<IModulePacketViewPlugIn>(view => view.SendModulePacketAsync("hero", payload)).ConfigureAwait(false);
    }

    /// <summary>Pays back part of a loan of the hero's account at the Emissário.</summary>
    /// <param name="player">The player.</param>
    /// <param name="loan">The loan's identifier.</param>
    /// <param name="amount">The WCoin to pay back.</param>
    /// <returns>Why it was refused (null when it went through) and the window after it.</returns>
    internal static async ValueTask<object> PayAsync(Player player, string? loan, int amount)
    {
        var settings = rules;
        if (player.OpenedNpc is not { } npc || npc.Definition.Number != settings.NpcNumber
            || player.SelectedCharacter is not { } character || player.Account is not { } account)
        {
            return new { refusal = "npc" };
        }

        if (!Guid.TryParse(loan, out var loanId))
        {
            return new { refusal = "loan" };
        }

        var gate = Paying.GetValue(player, _ => new SemaphoreSlim(1, 1));
        if (!await gate.WaitAsync(0).ConfigureAwait(false))
        {
            return new { refusal = "busy" };
        }

        try
        {
            var refusal = await PayPartAsync(player, character, account, loanId, amount).ConfigureAwait(false);
            return new { refusal, state = await StateAsync(player).ConfigureAwait(false) };
        }
        catch (Exception ex)
        {
            player.Logger.LogError(ex, "WCoin loans: the payment of {character} could not be made.", character.Name);
            return new { refusal = "failed" };
        }
        finally
        {
            gate.Release();
        }
    }

    /// <summary>
    /// Settles the loans whose time ran out, and tells the players online here about those and about their loans paid
    /// since; the WCoin arrive with it. A player who is away gets them at the next login.
    /// </summary>
    public async ValueTask ExecuteTaskAsync(GameContext gameContext)
    {
        if (!this._schedule.TryStartRun(gameContext, TimeSpan.FromSeconds(15)))
        {
            return;
        }

        try
        {
            var online = new Dictionary<Guid, Player>();
            await gameContext.ForEachPlayerAsync(player =>
            {
                if (player.Account is { } account && player.SelectedCharacter is not null && !player.PlayerState.CurrentState.IsDisconnectedOrFinished())
                {
                    lock (online)
                    {
                        online[account.GetId()] = player;
                    }
                }

                return Task.CompletedTask;
            }).ConfigureAwait(false);
            foreach (var loan in await LoanRecords.ExpireAsync().ConfigureAwait(false))
            {
                gameContext.LoggerFactory.CreateLogger<LoanPlugIn>().LogInformation("WCoin loans: loan {loan} ran out; {returned} WCoin went back.", loan.Id, loan.Returned);
                if (online.GetValueOrDefault(loan.Account) is not { } owner)
                {
                    continue;
                }

                await owner.ApplyPendingCashShopCoinGrantsAsync().ConfigureAwait(false);
                var expired = JsonSerializer.SerializeToUtf8Bytes(new { loanExpired = new { coins = loan.Coins, returned = loan.Returned, wcoin = owner.Account!.WCoinC } }, Json);
                await owner.InvokeViewPlugInAsync<IModulePacketViewPlugIn>(view => view.SendModulePacketAsync("hero", expired)).ConfigureAwait(false);
            }

            if (online.Count == 0)
            {
                return;
            }

            foreach (var loan in await LoanRecords.NewLoansAsync([.. online.Keys]).ConfigureAwait(false))
            {
                var player = online[loan.Account];
                await player.ApplyPendingCashShopCoinGrantsAsync().ConfigureAwait(false);
                await LoanRecords.AnnouncedAsync(loan.Id).ConfigureAwait(false);
                var payload = JsonSerializer.SerializeToUtf8Bytes(new { loanArrived = new { coins = loan.Coins, wcoin = player.Account!.WCoinC } }, Json);
                await player.InvokeViewPlugInAsync<IModulePacketViewPlugIn>(view => view.SendModulePacketAsync("hero", payload)).ConfigureAwait(false);
                player.Logger.LogInformation("WCoin loans: {coins} WCoin of loan {loan} reached {character}.", loan.Coins, loan.Id, player.SelectedCharacter?.Name);
            }
        }
        catch (Exception ex)
        {
            gameContext.LoggerFactory.CreateLogger<LoanPlugIn>().LogError(ex, "WCoin loans: the new loans could not be told.");
        }
    }

    private static async ValueTask<string?> PayPartAsync(Player player, DataModel.Entities.Character character, DataModel.Entities.Account account, Guid loan, int amount)
    {
        if (amount <= 0)
        {
            return "amount";
        }

        await player.ApplyPendingCashShopCoinGrantsAsync().ConfigureAwait(false);
        if (account.WCoinC < amount)
        {
            return "wcoin";
        }

        var result = await LoanRecords.PayAsync(character.Id, loan, amount).ConfigureAwait(false);
        switch (result)
        {
            case LoanRecords.PayResult.NotFound:
                return "loan";
            case LoanRecords.PayResult.Expired:
                return "expired";
            case LoanRecords.PayResult.Repaid:
                return "repaid";
            case LoanRecords.PayResult.Amount:
                return "amount";
        }

        await player.ApplyPendingCashShopCoinGrantsAsync().ConfigureAwait(false);
        player.Logger.LogInformation("WCoin loans: {character} paid back {amount} WCoin of loan {loan}.", character.Name, amount, loan);
        return null;
    }

    /// <summary>The Emissário's window: the rules, the balance and the account's last loans.</summary>
    private static async ValueTask<object> StateAsync(Player player)
    {
        var settings = rules;
        var account = player.Account!;
        var now = DateTime.UtcNow;
        var loans = await LoanRecords.LoansAsync(account.GetId(), Math.Max(1, settings.LoansShown)).ConfigureAwait(false);
        return new
        {
            centsPerCoin = settings.CentsPerCoin,
            minimum = settings.MinimumCoins,
            maximum = settings.MaximumCoins,
            interest = settings.InterestPercent,
            hours = settings.RepayHours,
            wcoin = account.WCoinC,
            loans = loans.Select(loan => new
            {
                id = loan.Id,
                coins = loan.Coins,
                cents = loan.Cents,
                owed = loan.Owed,
                paid = loan.Paid,
                created = DateTime.SpecifyKind(loan.CreatedAt, DateTimeKind.Utc),
                due = DateTime.SpecifyKind(loan.DueAt, DateTimeKind.Utc),
                seconds = (int)Math.Max(0, (DateTime.SpecifyKind(loan.DueAt, DateTimeKind.Utc) - now).TotalSeconds),
                state = loan.RepaidAt is not null ? "repaid" : loan.DueAt <= now ? "expired" : "open",
                refund = loan.RefundState,
                refundCents = loan.RefundCents,
                returned = loan.Returned ?? (int)((long)loan.Paid * loan.Coins / loan.Owed),
            }),
        };
    }
}
