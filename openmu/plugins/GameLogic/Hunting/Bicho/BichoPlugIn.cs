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
/// The Jogo do Bicho: the Bicheiro takes bets in WCoin on one of 25 animals; at each draw hour (four a day) a number of 00
/// to 99 is drawn, whose animal wins. A winning bet pays a fixed multiple of itself, as in the real game.
/// </summary>
/// <remarks>
/// A draw is a day and its round: round 1 is the first of <see cref="BichoSettings.DrawHours"/>. Bets go to the next draw;
/// they close at a draw and open for the next one <see cref="BichoSettings.ReopenSeconds"/> later.
/// </remarks>
[PlugIn]
[Guid("6b1d2f84-3c7e-4a90-b5d1-8e2f4c6a9d37")]
[Display(Name = "MekkaMU Jogo do Bicho", Description = "The Bicheiro takes bets in WCoin; a number is drawn four times a day and winning bets pay a fixed multiple.")]
public sealed class BichoPlugIn : IPlayerTalkToNpcPlugIn, IPeriodicTaskPlugIn, IPlayerStateChangedPlugIn, ISupportCustomConfiguration<BichoSettings>, ISupportDefaultCustomConfiguration
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);

    // One bet at a time per player: the balance is checked before the coins are taken.
    private static readonly ConditionalWeakTable<Player, SemaphoreSlim> Betting = new();

    // The window and the bets read the rules of the plugin, which only the plugin manager creates.
    private static BichoSettings rules = new();

    private readonly PerServerSchedule _schedule = new();

    // The draw everyone was told the bets of close soon, so the warning goes out once.
    private DateTime _warnedFor;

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
    /// <param name="animal">The animal, 1 to 25.</param>
    /// <param name="amount">The WCoin of the bet.</param>
    /// <returns>Why it was refused (null when it went through) and the window after it.</returns>
    internal static async ValueTask<object> BetAsync(Player player, int animal, int amount)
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
            var refusal = await PlaceAsync(player, character, account, settings, animal, amount).ConfigureAwait(false);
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
        var last = Previous(settings, now);
        try
        {
            // A draw the server was down at is drawn when it comes back.
            var draws = await BichoRecords.UndrawnAsync(last.Day, last.Round).ConfigureAwait(false);
            if (!draws.Contains((last.Day, last.Round)) && !await BichoRecords.IsDrawnAsync(last.Day, last.Round).ConfigureAwait(false))
            {
                draws.Add((last.Day, last.Round));
            }

            foreach (var (day, round) in draws)
            {
                await DrawAsync(gameContext, settings, day, round).ConfigureAwait(false);
            }

            var next = Next(settings, now);
            var left = next.At - now;
            if (left > TimeSpan.Zero && left <= TimeSpan.FromMinutes(settings.ClosingWarningMinutes) && this._warnedFor != next.At)
            {
                this._warnedFor = next.At;
                await WarnAsync(gameContext, (int)Math.Ceiling(left.TotalMinutes)).ConfigureAwait(false);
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

    private static List<int> Hours(BichoSettings settings)
    {
        var hours = settings.DrawHours.Where(hour => hour is >= 0 and < 24).Distinct().Order().ToList();
        return hours.Count > 0 ? hours : [22];
    }

    /// <summary>The draws of a day: when, and their round (1 for the first hour).</summary>
    private static IEnumerable<(DateTime At, DateOnly Day, int Round)> DrawsOf(BichoSettings settings, DateOnly day)
        => Hours(settings).Select((hour, index) => (day.ToDateTime(new TimeOnly(hour, 0)), day, index + 1));

    /// <summary>The last draw due at <paramref name="now"/>.</summary>
    private static (DateTime At, DateOnly Day, int Round) Previous(BichoSettings settings, DateTime now)
    {
        var today = DateOnly.FromDateTime(now);
        return DrawsOf(settings, today.AddDays(-1)).Concat(DrawsOf(settings, today)).Last(draw => draw.At <= now);
    }

    /// <summary>The first draw after <paramref name="now"/>.</summary>
    private static (DateTime At, DateOnly Day, int Round) Next(BichoSettings settings, DateTime now)
    {
        var today = DateOnly.FromDateTime(now);
        return DrawsOf(settings, today).Concat(DrawsOf(settings, today.AddDays(1))).First(draw => draw.At > now);
    }

    /// <summary>The hour of a round, for the window; the draws of before had only round 4, at 22:00.</summary>
    private static int HourOf(BichoSettings settings, int round)
    {
        var hours = Hours(settings);
        return round >= 1 && round <= hours.Count ? hours[round - 1] : 22;
    }

    /// <summary>The draw bets go to now, or null in the minute after a draw, while the bets are closed.</summary>
    private static (DateTime At, DateOnly Day, int Round)? BettingDraw(BichoSettings settings)
    {
        var now = LocalNow(settings);
        if (now < Previous(settings, now).At.AddSeconds(settings.ReopenSeconds))
        {
            return null;
        }

        return Next(settings, now);
    }

    private static async ValueTask<string?> PlaceAsync(Player player, DataModel.Entities.Character character, DataModel.Entities.Account account, BichoSettings settings, int animal, int amount)
    {
        if (BettingDraw(settings) is not { } draw)
        {
            return "closed";
        }

        if (animal < 1 || animal > 25)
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

        var placed = await BichoRecords.BetAsync(character.Id, draw.Day, draw.Round, 1, animal, amount, settings.DailyLimit, 0).ConfigureAwait(false);
        switch (placed)
        {
            case BichoRecords.BetResult.DailyLimit:
            case BichoRecords.BetResult.KindLimit:
                return "limit";
            case BichoRecords.BetResult.Closed:
                return "closed";
        }

        await player.ApplyPendingCashShopCoinGrantsAsync().ConfigureAwait(false);
        Achievements.AchievementPlugIn.Spent(player, "bicho", 1);
        Achievements.AchievementPlugIn.Spent(player, "wcoin", amount);
        player.Logger.LogInformation("Jogo do Bicho: {character} bet {amount} WCoin on animal {animal}.", character.Name, amount, animal);
        return null;
    }

    /// <summary>The Bicheiro's window: the rules, the account's bets of the next draw and the last draws.</summary>
    private static async ValueTask<object> StateAsync(Player player)
    {
        var settings = rules;
        var now = LocalNow(settings);
        var draw = BettingDraw(settings);
        // Seconds until the draw, or until the bets open again after it.
        var until = draw is { } next ? next.At : Previous(settings, now).At.AddSeconds(settings.ReopenSeconds);
        var account = player.Account!;
        var bets = draw is { } open ? await BichoRecords.BetsAsync(account.GetId(), open.Day, open.Round).ConfigureAwait(false) : [];
        var spent = draw is { } today ? await BichoRecords.SpentAsync(account.GetId(), today.Day).ConfigureAwait(false) : 0;
        var draws = await BichoRecords.DrawsAsync(Math.Max(1, settings.ResultsShown)).ConfigureAwait(false);
        return new
        {
            open = draw is not null,
            seconds = (int)Math.Max(0, (until - now).TotalSeconds),
            drawHours = Hours(settings),
            nextHour = draw is { } coming ? coming.At.Hour : (int?)null,
            minimum = settings.MinimumBet,
            dailyLimit = settings.DailyLimit,
            pay = settings.Pay,
            animals = settings.Animals,
            wcoin = account.WCoinC,
            spent,
            bets = bets.Select(bet => new { character = bet.Character, animal = bet.Guess, amount = bet.Amount }),
            draws = draws.Select(drawn => new
            {
                day = drawn.Day.ToString("yyyy-MM-dd"),
                hour = HourOf(settings, drawn.Round),
                number = drawn.Number,
                animal = AnimalOf(drawn.Number),
                staked = drawn.Staked,
                paid = drawn.Paid,
                winners = drawn.Winners.Select(winner => new { character = winner.Character, amount = winner.Amount, prize = winner.Prize }),
            }),
        };
    }

    /// <summary>Tells everyone in the game the bets of the next draw close in a few minutes.</summary>
    private static async ValueTask WarnAsync(GameContext gameContext, int minutes)
    {
        var payload = JsonSerializer.SerializeToUtf8Bytes(new { bichoClosing = new { minutes } }, Json);
        await gameContext.ForEachPlayerAsync(async player =>
        {
            if (player.SelectedCharacter is null || player.PlayerState.CurrentState.IsDisconnectedOrFinished())
            {
                return;
            }

            await player.InvokeViewPlugInAsync<IModulePacketViewPlugIn>(view => view.SendModulePacketAsync("hero", payload)).ConfigureAwait(false);
        }).ConfigureAwait(false);
    }

    /// <summary>Draws a round of a day, pays its winners and tells every player the number; the winners also hear their prize.</summary>
    private static async ValueTask DrawAsync(GameContext gameContext, BichoSettings settings, DateOnly day, int round)
    {
        var number = RandomNumberGenerator.GetInt32(100);
        if (await BichoRecords.DrawAsync(day, round, number, [settings.Pay, 0, 0, 0]).ConfigureAwait(false) is not { } winners)
        {
            return;
        }

        gameContext.LoggerFactory.CreateLogger<BichoPlugIn>().LogInformation(
            "Jogo do Bicho: {day} draw {round} drew {number:00}, {winners} winning bets paid {paid} WCoin.", day, round, number, winners.Count, winners.Sum(w => (long)w.Prize));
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

            var payload = JsonSerializer.SerializeToUtf8Bytes(new { bichoDraw = new { day = day.ToString("yyyy-MM-dd"), hour = HourOf(settings, round), number, animal = AnimalOf(number), monster = settings.Animals.ElementAtOrDefault(AnimalOf(number) - 1), winners = winners.Count, prize } }, Json);
            await player.InvokeViewPlugInAsync<IModulePacketViewPlugIn>(view => view.SendModulePacketAsync("hero", payload)).ConfigureAwait(false);
        }).ConfigureAwait(false);
    }
}
