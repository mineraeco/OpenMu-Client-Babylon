// <copyright file="BichoPlugIn.cs" company="MUnique">
// Licensed under the MIT License. See LICENSE file in the project root for full license information.
// </copyright>

namespace MUnique.OpenMU.GameLogic.Hunting.Bicho;

using System.Runtime.CompilerServices;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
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
/// The Jogo do Bicho: the Bicheiro takes bets in WCoin on the animal or the last two, three or four digits of a number
/// of 0000 to 9999, drawn every day at the draw hour. A winning bet pays a fixed multiple of itself, as in the real game.
/// </summary>
[PlugIn]
[Guid("6b1d2f84-3c7e-4a90-b5d1-8e2f4c6a9d37")]
[Display(Name = "MekkaMU Jogo do Bicho", Description = "The Bicheiro takes bets in WCoin; a number is drawn every day and winning bets pay a fixed multiple.")]
public sealed class BichoPlugIn : IPlayerTalkToNpcPlugIn, IPeriodicTaskPlugIn, IPlayerStateChangedPlugIn, ISupportCustomConfiguration<BichoSettings>, ISupportDefaultCustomConfiguration
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);

    // One bet at a time per player: the balance is checked before the coins are taken.
    private static readonly ConditionalWeakTable<Player, SemaphoreSlim> Betting = new();

    // The window and the bets read the rules of the plugin, which only the plugin manager creates.
    private static BichoSettings rules = new();

    private readonly PerServerSchedule _schedule = new();

    public BichoSettings? Configuration
    {
        get => rules;
        set => rules = value ?? new BichoSettings();
    }

    public object CreateDefaultConfig() => new BichoSettings();

    public void ForceStart() => this._schedule.ForceStart();

    /// <summary>A prize won while away reaches the account when one of its characters enters the game.</summary>
    public async ValueTask PlayerStateChangedAsync(Player player, State previousState, State currentState)
    {
        if (currentState == PlayerState.EnteredWorld && previousState != PlayerState.EnteredWorld && player.Account is not null)
        {
            await player.ApplyPendingCashShopCoinGrantsAsync().ConfigureAwait(false);
        }
    }

    public async ValueTask PlayerTalksToNpcAsync(Player player, NonPlayerCharacter npc, NpcTalkEventArgs eventArgs)
    {
        if (npc.Definition.Number != rules.NpcNumber || player.Account is null)
        {
            return;
        }

        eventArgs.HasBeenHandled = true;
        eventArgs.LeavesDialogOpen = true;
        var payload = JsonSerializer.SerializeToUtf8Bytes(new { bicho = await StateAsync(player).ConfigureAwait(false) }, Json);
        await player.InvokeViewPlugInAsync<IModulePacketViewPlugIn>(view => view.SendModulePacketAsync("hero", payload)).ConfigureAwait(false);
    }

    /// <summary>Places a bet of the hero at the Bicheiro.</summary>
    /// <param name="player">The player.</param>
    /// <param name="kind">1 for the animal, 2 for the last two digits, 3 for the last three, 4 for all four.</param>
    /// <param name="guess">The animal (1 to 25) or the number.</param>
    /// <param name="amount">The WCoin of the bet.</param>
    /// <returns>Why it was refused (null when it went through) and the window after it.</returns>
    internal static async ValueTask<object> BetAsync(Player player, int kind, int guess, int amount)
    {
        var settings = rules;
        if (player.OpenedNpc is not { } npc || npc.Definition.Number != settings.NpcNumber
            || player.SelectedCharacter is not { } character || player.Account is not { } account)
        {
            return new { refusal = "npc" };
        }

        var gate = Betting.GetValue(player, _ => new SemaphoreSlim(1, 1));
        if (!await gate.WaitAsync(0).ConfigureAwait(false))
        {
            return new { refusal = "busy" };
        }

        try
        {
            var refusal = await PlaceAsync(player, character, account, settings, kind, guess, amount).ConfigureAwait(false);
            return new { refusal, state = await StateAsync(player).ConfigureAwait(false) };
        }
        catch (Exception ex)
        {
            player.Logger.LogError(ex, "Jogo do Bicho: the bet of {character} could not be placed.", character.Name);
            return new { refusal = "failed" };
        }
        finally
        {
            gate.Release();
        }
    }

    public async ValueTask ExecuteTaskAsync(GameContext gameContext)
    {
        if (!this._schedule.TryStartRun(gameContext, TimeSpan.FromSeconds(20)))
        {
            return;
        }

        var settings = rules;
        var now = LocalNow(settings);
        var today = DateOnly.FromDateTime(now);
        var drawnToday = now.Hour >= settings.DrawHour;
        var due = drawnToday ? today : today.AddDays(-1);
        try
        {
            // A day the server was down at the draw is drawn when it comes back.
            var days = await BichoRecords.UndrawnDaysAsync(due).ConfigureAwait(false);
            if (drawnToday && !days.Contains(today) && !await BichoRecords.IsDrawnAsync(today).ConfigureAwait(false))
            {
                days.Add(today);
            }

            foreach (var day in days)
            {
                await DrawAsync(gameContext, settings, day).ConfigureAwait(false);
            }
        }
        catch (Exception ex)
        {
            gameContext.LoggerFactory.CreateLogger<BichoPlugIn>().LogError(ex, "Jogo do Bicho: the draw failed.");
        }
    }

    /// <summary>The animal (1 to 25) of a drawn number: 01 to 04 is the first, 97 to 00 the last.</summary>
    internal static int AnimalOf(int number) => number % 100 == 0 ? 25 : ((number % 100) - 1) / 4 + 1;

    private static DateTime LocalNow(BichoSettings settings) => DateTime.UtcNow.AddHours(settings.UtcOffsetHours);

    /// <summary>The day bets go to now, or null while the bets are closed (from the draw until midnight).</summary>
    private static DateOnly? BettingDay(BichoSettings settings)
    {
        var now = LocalNow(settings);
        return now.Hour < settings.DrawHour ? DateOnly.FromDateTime(now) : null;
    }

    private static async ValueTask<string?> PlaceAsync(Player player, DataModel.Entities.Character character, DataModel.Entities.Account account, BichoSettings settings, int kind, int guess, int amount)
    {
        if (BettingDay(settings) is not { } day)
        {
            return "closed";
        }

        var highest = kind switch { 1 => 25, 2 => 99, 3 => 999, 4 => 9999, _ => -1 };
        if (highest < 0 || guess < (kind == 1 ? 1 : 0) || guess > highest)
        {
            return "guess";
        }

        if (amount < settings.MinimumBet || amount > settings.DailyLimit)
        {
            return "amount";
        }

        if (account.WCoinC < amount)
        {
            return "wcoin";
        }

        var kindLimit = settings.KindLimits.ElementAtOrDefault(kind - 1);
        var placed = await BichoRecords.BetAsync(character.Id, day, kind, guess, amount, settings.DailyLimit, kindLimit).ConfigureAwait(false);
        switch (placed)
        {
            case BichoRecords.BetResult.DailyLimit:
                return "limit";
            case BichoRecords.BetResult.KindLimit:
                return "kindLimit";
            case BichoRecords.BetResult.Closed:
                return "closed";
        }

        await player.ApplyPendingCashShopCoinGrantsAsync().ConfigureAwait(false);
        player.Logger.LogInformation("Jogo do Bicho: {character} bet {amount} WCoin on {kind}/{guess}.", character.Name, amount, kind, guess);
        return null;
    }

    /// <summary>The Bicheiro's window: the rules, the account's bets of the day and the last draws.</summary>
    private static async ValueTask<object> StateAsync(Player player)
    {
        var settings = rules;
        var now = LocalNow(settings);
        var day = BettingDay(settings);
        // Seconds until the draw, or until the bets open again at midnight.
        var next = day is null ? now.Date.AddDays(1) : now.Date.AddHours(settings.DrawHour);
        var account = player.Account!;
        var bets = day is { } open ? await BichoRecords.BetsAsync(account.GetId(), open).ConfigureAwait(false) : [];
        var draws = await BichoRecords.DrawsAsync(Math.Max(1, settings.ResultsShown)).ConfigureAwait(false);
        return new
        {
            open = day is not null,
            seconds = (int)Math.Max(0, (next - now).TotalSeconds),
            drawHour = settings.DrawHour,
            minimum = settings.MinimumBet,
            dailyLimit = settings.DailyLimit,
            kindLimits = settings.KindLimits,
            pays = settings.Pays,
            animals = settings.Animals,
            wcoin = account.WCoinC,
            spent = bets.Sum(bet => bet.Amount),
            bets = bets.Select(bet => new { character = bet.Character, kind = bet.Kind, guess = bet.Guess, amount = bet.Amount }),
            draws = draws.Select(draw => new
            {
                day = draw.Day.ToString("yyyy-MM-dd"),
                number = draw.Number,
                animal = AnimalOf(draw.Number),
                staked = draw.Staked,
                paid = draw.Paid,
                winners = draw.Winners.Select(winner => new { character = winner.Character, kind = winner.Kind, guess = winner.Guess, prize = winner.Prize }),
            }),
        };
    }

    /// <summary>Draws a day, pays its winners and tells every player the number; the winners also hear their prize.</summary>
    private static async ValueTask DrawAsync(GameContext gameContext, BichoSettings settings, DateOnly day)
    {
        var number = RandomNumberGenerator.GetInt32(10000);
        if (await BichoRecords.DrawAsync(day, number, settings.Pays).ConfigureAwait(false) is not { } winners)
        {
            return;
        }

        gameContext.LoggerFactory.CreateLogger<BichoPlugIn>().LogInformation(
            "Jogo do Bicho: {day} drew {number:0000}, {winners} winning bets paid {paid} WCoin.", day, number, winners.Count, winners.Sum(w => (long)w.Prize));
        var prizes = winners.GroupBy(winner => winner.Account).ToDictionary(group => group.Key, group => group.Sum(winner => winner.Prize));
        await gameContext.ForEachPlayerAsync(async player =>
        {
            if (player.Account is not { } account || player.SelectedCharacter is null || player.PlayerState.CurrentState.IsDisconnectedOrFinished())
            {
                return;
            }

            var prize = prizes.GetValueOrDefault(account.GetId());
            if (prize > 0)
            {
                await player.ApplyPendingCashShopCoinGrantsAsync().ConfigureAwait(false);
            }

            var payload = JsonSerializer.SerializeToUtf8Bytes(new { bichoDraw = new { day = day.ToString("yyyy-MM-dd"), number, animal = AnimalOf(number), monster = settings.Animals.ElementAtOrDefault(AnimalOf(number) - 1), winners = winners.Count, prize } }, Json);
            await player.InvokeViewPlugInAsync<IModulePacketViewPlugIn>(view => view.SendModulePacketAsync("hero", payload)).ConfigureAwait(false);
        }).ConfigureAwait(false);
    }
}
