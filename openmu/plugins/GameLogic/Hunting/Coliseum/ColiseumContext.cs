// <copyright file="ColiseumContext.cs" company="MUnique">
// Licensed under the MIT License. See LICENSE file in the project root for full license information.
// </copyright>

namespace MUnique.OpenMU.GameLogic.Hunting.Coliseum;

using MUnique.OpenMU.DataModel.Configuration;
using MUnique.OpenMU.GameLogic.Attributes;
using MUnique.OpenMU.GameLogic.MiniGames;
using MUnique.OpenMU.Pathfinding;
using Microsoft.Extensions.Logging;
using Model = MUnique.OpenMU.Persistence.BasicModel;

/// <summary>
/// One fight of two players in their own copy of the Coliseum. The first round starts after a longer wait, then
/// each round starts with a countdown at the two sides of the ring; the first death ends it. The fight ends when
/// a fighter won enough rounds, the time ran out or a fighter left. Spectators stand outside the rail. Until the
/// first round starts anyone but the fighters can bet on a fighter, watching or from the Coliseum window, in a pool
/// of their own.
/// </summary>
internal sealed class ColiseumContext : MiniGameContext
{
    /// <summary>The number of the Coliseum map.</summary>
    public const short MapNumber = 83;

    private static readonly TimeSpan Tick = TimeSpan.FromMilliseconds(250);
    private static readonly TimeSpan ArrivalTime = TimeSpan.FromSeconds(20);

    private readonly Player[] _fighters;
    private readonly string[] _names;
    private readonly int[] _wins = new int[2];
    private readonly ExitGate[] _gates;
    private readonly ColiseumSettings _rules;
    private int _loser = -1;
    private DateTime _ends;
    private DateTime _countdownEnds;
    private int _outcome = -1;
    private readonly object _sync = new();
    private readonly HashSet<Player> _spectators = [];
    private readonly Dictionary<Player, Bet> _bets = [];
    private readonly long[] _pool = new long[2];

    public ColiseumContext(MiniGameDefinition definition, Guid id, int number, Player first, Player second, int stake, ColiseumSettings rules, IMapInitializer mapInitializer)
        : base(new MiniGameMapKey(MapNumber, 0, id.ToString()), definition, first.GameContext, mapInitializer)
    {
        this.Id = id;
        this.Number = number;
        this.Stake = stake;
        this._rules = rules;
        this._fighters = [first, second];
        this._names = [first.SelectedCharacter!.Name, second.SelectedCharacter!.Name];
        this._gates = [Gate(this.Map.Definition, 121, Direction.East), Gate(this.Map.Definition, 135, Direction.West)];
        this._ends = DateTime.UtcNow.Add(ArrivalTime);
        this.StandGate = new Model.ExitGate { Map = this.Map.Definition, X1 = 125, X2 = 131, Y1 = 114, Y2 = 115, Direction = Direction.South };
    }

    private enum Phase
    {
        Arrival,
        Countdown,
        Fight,
        Round,
        Ended,
    }

    public Guid Id { get; }

    public int Stake { get; }

    /// <summary>Gets the number of the fight in the Coliseum window.</summary>
    public int Number { get; }

    /// <summary>Gets where the spectators stand, at the edge of the ring.</summary>
    public ExitGate StandGate { get; }

    /// <summary>Gets a value indicating whether the fight has a result.</summary>
    public bool IsOver => this.CurrentPhase == Phase.Ended;

    /// <summary>Gets a value indicating whether the fighters can hurt each other now.</summary>
    public bool IsRoundRunning => this.CurrentPhase == Phase.Fight;

    /// <inheritdoc />
    public override bool AllowPlayerKilling => true;

    private Phase CurrentPhase { get; set; } = Phase.Arrival;

    /// <summary>Gets a value indicating whether the spectators can still bet: until the first round starts.</summary>
    private bool BetsOpen => this._rules.MaximumBet > 0
        && this.CurrentPhase is Phase.Arrival or Phase.Countdown
        && this._wins[0] + this._wins[1] == 0;

    public bool Has(Player player) => this.SideOf(player) >= 0;

    /// <summary>The side of the ring of a fighter, while the fight runs.</summary>
    public ExitGate? GetGate(Player player)
        => this.CurrentPhase != Phase.Ended && this.SideOf(player) is var side and >= 0 ? this._gates[side] : null;

    /// <summary>A line of the board: who fights, how it stands and the player's own bet.</summary>
    public object GetSummary(Player player)
    {
        lock (this._sync)
        {
            var bet = this._bets.GetValueOrDefault(player);
            return new
            {
                id = this.Number,
                first = this._names[0],
                second = this._names[1],
                wins = this._wins,
                stake = this.Stake,
                spectators = this._spectators.Count,
                betsOpen = this.BetsOpen,
                pool = this._pool,
                mine = this.Has(player),
                bet = bet is null ? null : new { side = bet.Side, amount = bet.Amount },
            };
        }
    }

    /// <summary>A player who doesn't fight here bets on a fighter (0 or 1), watching or from the Coliseum window.</summary>
    /// <returns>Null on success, or why the bet wasn't taken.</returns>
    public async ValueTask<string?> BetAsync(Player player, int side, int amount)
    {
        if (this.Has(player))
        {
            return "ownFight";
        }

        if (!this.BetsOpen)
        {
            return "betsClosed";
        }

        if (side is not (0 or 1) || amount <= 0 || amount > this._rules.MaximumBet)
        {
            return "bet";
        }

        if ((player.Account?.WCoinC ?? 0) < amount)
        {
            return "wcoin";
        }

        lock (this._sync)
        {
            if (this._bets.ContainsKey(player))
            {
                return "betTwice";
            }

            this._bets[player] = new Bet(side, amount);
        }

        if (!await ColiseumRecords.BetAsync(this.Id, player, side + 1, amount).ConfigureAwait(false))
        {
            lock (this._sync)
            {
                this._bets.Remove(player);
            }

            return "betTwice";
        }

        lock (this._sync)
        {
            this._pool[side] += amount;
        }

        await this.SendWatchStatusAsync().ConfigureAwait(false);
        return null;
    }

    /// <summary>Moves both fighters into the ring and starts the fight.</summary>
    public async ValueTask StartAsync()
    {
        for (var side = 0; side < 2; side++)
        {
            await this._fighters[side].WarpToAsync(this._gates[side]).ConfigureAwait(false);
        }

        // The loop outlives the request of the player, so it must not inherit its persistence lock.
        using (ExecutionContext.SuppressFlow())
        {
            _ = Task.Run(this.RunAsync);
        }
    }

    /// <inheritdoc />
    protected override async ValueTask OnObjectAddedToMapAsync((GameMap Map, ILocateable Object) args)
    {
        await base.OnObjectAddedToMapAsync(args).ConfigureAwait(false);
        if (args.Object is Player player)
        {
            if (this.Has(player))
            {
                await this.SendStatusAsync(player).ConfigureAwait(false);
            }
            else
            {
                lock (this._sync)
                {
                    this._spectators.Add(player);
                }

                await this.SendWatchStatusAsync(player).ConfigureAwait(false);
            }
        }
    }

    /// <inheritdoc />
    protected override async ValueTask OnObjectRemovedFromMapAsync((GameMap Map, ILocateable Object) args)
    {
        await base.OnObjectRemovedFromMapAsync(args).ConfigureAwait(false);
        if (args.Object is Player player && !this.Has(player))
        {
            lock (this._sync)
            {
                this._spectators.Remove(player);
            }

            // The window closes the clock of the spectator.
            await ColiseumPlugIn.SendAsync(player, new { watch = (object?)null }).ConfigureAwait(false);
        }
    }

    /// <inheritdoc />
    protected override void OnPlayerDied(object? sender, DeathInformation e)
    {
        base.OnPlayerDied(sender, e);
        if (sender is Player player && this.SideOf(player) is var side and >= 0 && this.CurrentPhase == Phase.Fight)
        {
            Interlocked.CompareExchange(ref this._loser, side, -1);
        }
    }

    private static ExitGate Gate(GameMapDefinition map, byte x, Direction direction)
        => new Model.ExitGate { Map = map, X1 = x, X2 = x, Y1 = 128, Y2 = 128, Direction = direction };

    private int SideOf(Player player) => player == this._fighters[0] ? 0 : player == this._fighters[1] ? 1 : -1;

    private bool IsInside(int side)
    {
        var fighter = this._fighters[side];
        return fighter.CurrentMiniGame == this && !fighter.PlayerState.CurrentState.IsDisconnectedOrFinished();
    }

    private async Task RunAsync()
    {
        try
        {
            if (await this.WaitForAsync(() => this._fighters.All(f => f.CurrentMap == this.Map && f.IsAlive)).ConfigureAwait(false))
            {
                // The wait before the first round doesn't count for the time of the fight.
                this._ends = DateTime.UtcNow.AddSeconds(this._rules.StartSeconds + this._rules.FightSeconds);
                await this.PlayRoundsAsync().ConfigureAwait(false);
            }

            await this.FinishAsync().ConfigureAwait(false);
        }
        catch (Exception ex)
        {
            this.Logger.LogError(ex, "{context}: Unexpected error in the coliseum.", this);
        }
        finally
        {
            ColiseumBoard.Remove(this);

            // Moves the fighters to the safezone when they're still here, and releases the map.
            await this.DisposeAsync().ConfigureAwait(false);
        }
    }

    private async ValueTask PlayRoundsAsync()
    {
        while (true)
        {
            this.CurrentPhase = Phase.Countdown;
            var first = this._wins[0] + this._wins[1] == 0;
            this._countdownEnds = DateTime.UtcNow.AddSeconds(first ? this._rules.StartSeconds : this._rules.CountdownSeconds);
            await this.SendStatusAsync().ConfigureAwait(false);
            if (!await this.WaitForAsync(() => DateTime.UtcNow >= this._countdownEnds).ConfigureAwait(false))
            {
                return;
            }

            Volatile.Write(ref this._loser, -1);
            this.CurrentPhase = Phase.Fight;
            await this.SendStatusAsync().ConfigureAwait(false);
            if (!await this.WaitForAsync(() => Volatile.Read(ref this._loser) >= 0).ConfigureAwait(false))
            {
                return;
            }

            var loser = Volatile.Read(ref this._loser);
            var winner = 1 - loser;
            this._wins[winner]++;
            this.CurrentPhase = Phase.Round;
            await this.SendStatusAsync().ConfigureAwait(false);
            if (this._wins[winner] >= this._rules.RoundsToWin)
            {
                return;
            }

            // The loser respawns at its side by itself. Then the winner goes back to its own, healed.
            if (!await this.WaitForAsync(() => this._fighters[loser].IsAlive && this._fighters[loser].CurrentMap == this.Map).ConfigureAwait(false))
            {
                return;
            }

            var survivor = this._fighters[winner];
            if (survivor.IsAlive)
            {
                foreach (var regeneration in Stats.IntervalRegenerationAttributes)
                {
                    survivor.Attributes![regeneration.CurrentAttribute] = survivor.Attributes[regeneration.MaximumAttribute];
                }

                survivor.IsAlive = false;
                await survivor.RespawnAtAsync(this._gates[winner]).ConfigureAwait(false);
            }

            if (!await this.WaitForAsync(() => this._fighters.All(f => f.IsAlive && f.CurrentMap == this.Map)).ConfigureAwait(false))
            {
                return;
            }
        }
    }

    /// <summary>Waits until the condition is met, while both fighters are here and the time didn't run out.</summary>
    private async ValueTask<bool> WaitForAsync(Func<bool> condition)
    {
        while (this.IsInside(0) && this.IsInside(1) && DateTime.UtcNow < this._ends)
        {
            if (condition())
            {
                return true;
            }

            // Nobody fights in a party here.
            foreach (var fighter in this._fighters)
            {
                if (fighter.Party is { } party)
                {
                    await party.KickMySelfAsync(fighter).ConfigureAwait(false);
                }
            }

            await Task.Delay(Tick).ConfigureAwait(false);
        }

        return false;
    }

    private async ValueTask FinishAsync()
    {
        // A fighter who left loses. Else the rounds decide, and equal rounds are a draw.
        var (inside0, inside1) = (this.IsInside(0), this.IsInside(1));
        this._outcome = inside0 && !inside1 ? 1
            : inside1 && !inside0 ? 2
            : this._wins[0] > this._wins[1] ? 1
            : this._wins[1] > this._wins[0] ? 2
            : 0;
        this.CurrentPhase = Phase.Ended;
        List<Player> bettors;
        lock (this._sync)
        {
            bettors = [.. this._bets.Keys];
        }

        await ColiseumRecords.FinishAsync(this.Id, this._wins[0], this._wins[1], this._outcome, this._fighters.Concat(bettors)).ConfigureAwait(false);
        await this.SendStatusAsync().ConfigureAwait(false);
        await this.SendBetResultsAsync(bettors).ConfigureAwait(false);
        var winner = this._outcome - 1;
        await ColiseumPlugIn.AnnounceAsync(this.GameContext, new
        {
            kind = "result",
            name = this._names[winner < 0 ? 0 : winner],
            target = this._names[winner < 0 ? 1 : 1 - winner],
            wins = winner < 0 ? new[] { this._wins[0], this._wins[1] } : new[] { this._wins[winner], this._wins[1 - winner] },
            draw = winner < 0,
            stake = this.Stake,
        }).ConfigureAwait(false);

        var leave = DateTime.UtcNow.AddSeconds(this._rules.EndSeconds);
        while (DateTime.UtcNow < leave && (this.IsInside(0) || this.IsInside(1)))
        {
            await Task.Delay(Tick).ConfigureAwait(false);
        }
    }

    private async ValueTask SendStatusAsync()
    {
        for (var side = 0; side < 2; side++)
        {
            if (this.IsInside(side))
            {
                await this.SendStatusAsync(this._fighters[side]).ConfigureAwait(false);
            }
        }

        await this.SendWatchStatusAsync().ConfigureAwait(false);
    }

    private async ValueTask SendWatchStatusAsync()
    {
        List<Player> spectators;
        lock (this._sync)
        {
            spectators = [.. this._spectators];
        }

        foreach (var spectator in spectators)
        {
            await this.SendWatchStatusAsync(spectator).ConfigureAwait(false);
        }
    }

    /// <summary>The fight as a spectator sees it: both fighters, the score, the pool and the own bet.</summary>
    private ValueTask SendWatchStatusAsync(Player spectator)
    {
        var now = DateTime.UtcNow;
        object watch;
        lock (this._sync)
        {
            var bet = this._bets.GetValueOrDefault(spectator);
            var winner = this._outcome - 1;

            var payout = bet is null || this.CurrentPhase != Phase.Ended ? 0 : this.PayoutOf(bet);
            watch = new
            {
                id = this.Number,
                phase = this.CurrentPhase.ToString().ToLowerInvariant(),
                round = Math.Min(this._wins[0] + this._wins[1] + (this.CurrentPhase is Phase.Round or Phase.Ended ? 0 : 1), (2 * this._rules.RoundsToWin) - 1),
                rounds = (2 * this._rules.RoundsToWin) - 1,
                names = this._names,
                wins = this._wins,
                seconds = (int)Math.Clamp(Math.Ceiling((this._ends - now).TotalSeconds), 0, this._rules.FightSeconds),
                countdown = (int)Math.Max(0, Math.Ceiling((this._countdownEnds - now).TotalSeconds)),
                stake = this.Stake,
                result = this.CurrentPhase != Phase.Ended ? null : winner < 0 ? "draw" : winner == 0 ? "first" : "second",
                betsOpen = this.BetsOpen,
                maxBet = this._rules.MaximumBet,
                wcoin = spectator.Account?.WCoinC ?? 0,
                pool = this._pool,
                bet = bet is null ? null : new { side = bet.Side, amount = bet.Amount },
                payout,
            };
        }

        return ColiseumPlugIn.SendAsync(spectator, new { watch });
    }

    private ValueTask SendStatusAsync(Player player)
    {
        var side = this.SideOf(player);
        var enemy = this._fighters[1 - side];
        var now = DateTime.UtcNow;
        return ColiseumPlugIn.SendAsync(player, new
        {
            fight = new
            {
                phase = this.CurrentPhase.ToString().ToLowerInvariant(),
                round = Math.Min(this._wins[0] + this._wins[1] + (this.CurrentPhase is Phase.Round or Phase.Ended ? 0 : 1), (2 * this._rules.RoundsToWin) - 1),
                rounds = (2 * this._rules.RoundsToWin) - 1,
                enemy = this._names[1 - side],
                enemyId = enemy.Id,
                wins = new[] { this._wins[side], this._wins[1 - side] },
                seconds = (int)Math.Clamp(Math.Ceiling((this._ends - now).TotalSeconds), 0, this._rules.FightSeconds),
                countdown = (int)Math.Max(0, Math.Ceiling((this._countdownEnds - now).TotalSeconds)),
                stake = this.Stake,
                result = this.CurrentPhase != Phase.Ended ? null : this._outcome == 0 ? "draw" : this._outcome == side + 1 ? "win" : "loss",
                prize = this._outcome == 0 ? this.Stake : this._outcome == side + 1 ? 2 * this.Stake : 0,
            },
        });
    }

    /// <summary>The same split as mu_plugins.coliseum_settle: who bet on the winner shares the whole pool; no winner refunds.</summary>
    private int PayoutOf(Bet bet)
    {
        var winner = this._outcome - 1;
        return winner < 0 || this._pool[winner] == 0 ? bet.Amount
            : bet.Side == winner ? (int)((long)bet.Amount * (this._pool[0] + this._pool[1]) / this._pool[winner])
            : 0;
    }

    /// <summary>Who bet from the Coliseum window, away from the ring, learns how the bet went.</summary>
    private async ValueTask SendBetResultsAsync(List<Player> bettors)
    {
        foreach (var bettor in bettors)
        {
            object notice;
            lock (this._sync)
            {
                if (this._spectators.Contains(bettor) || this._bets.GetValueOrDefault(bettor) is not { } bet)
                {
                    continue;
                }

                notice = new
                {
                    kind = "bet",
                    name = this._names[0],
                    target = this._names[1],
                    stake = bet.Amount,
                    payout = this.PayoutOf(bet),
                    draw = this._outcome == 0 || this._pool[this._outcome - 1] == 0,
                };
            }

            await ColiseumPlugIn.SendAsync(bettor, new { notice }).ConfigureAwait(false);
        }
    }

    private sealed record Bet(int Side, int Amount);
}
