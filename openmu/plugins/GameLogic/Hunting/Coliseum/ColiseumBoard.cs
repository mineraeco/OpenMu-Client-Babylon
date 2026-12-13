// <copyright file="ColiseumBoard.cs" company="MUnique">
// Licensed under the MIT License. See LICENSE file in the project root for full license information.
// </copyright>

namespace MUnique.OpenMU.GameLogic.Hunting.Coliseum;

using MUnique.OpenMU.GameLogic.GuildWar;
using MUnique.OpenMU.GameLogic.PlayerActions.PlayerStore;
using MUnique.OpenMU.GameLogic.PlayerActions.MiniGames;
using Microsoft.Extensions.Logging;

/// <summary>
/// The open challenges and the running fights of the server. A player opens a challenge for everyone or for one
/// player; whoever may take it accepts it, and both are moved into the Coliseum. Others can watch a fight and bet
/// on it. Nothing here outlives the server.
/// </summary>
internal static class ColiseumBoard
{
    private static readonly object Sync = new();
    private static readonly List<Challenge> Challenges = [];
    private static readonly List<ColiseumContext> Fights = [];
    private static int lastId;

    /// <summary>The Coliseum window: the open challenges, the running fights and the rules.</summary>
    public static object GetBoard(Player player)
    {
        var rules = ColiseumPlugIn.Rules;
        var name = player.SelectedCharacter?.Name;
        var now = DateTime.UtcNow;
        lock (Sync)
        {
            Prune(now);
            return new
            {
                challenges = Challenges.Select(c => new
                {
                    id = c.Id,
                    name = c.Name,
                    target = c.Target,
                    stake = c.Stake,
                    mine = c.Creator == player,
                    forMe = c.Target is { } target && string.Equals(target, name, StringComparison.OrdinalIgnoreCase),
                    seconds = (int)Math.Ceiling((c.Until - now).TotalSeconds),
                }).ToList(),
                fights = Fights.Select(f => f.GetSummary(player)).ToList(),
                wcoin = player.Account?.WCoinC ?? 0,
                maxStake = rules.MaximumStake,
                maxBet = rules.MaximumBet,
                rounds = (2 * rules.RoundsToWin) - 1,
                minutes = (int)Math.Ceiling(rules.FightSeconds / 60.0),
                waitSeconds = rules.ChallengeSeconds,
                startSeconds = rules.StartSeconds,
            };
        }
    }

    /// <summary>Whether the player is one of the two fighters of a running fight.</summary>
    public static bool IsFighting(Player player)
    {
        lock (Sync)
        {
            return Fights.Any(f => f.Has(player));
        }
    }

    /// <summary>Opens a challenge of the player.</summary>
    /// <returns>Null on success, or why it can't be opened.</returns>
    public static async ValueTask<string?> OpenAsync(Player player, int stake, string? target)
    {
        if (player.SelectedCharacter is not { } character)
        {
            return "failed";
        }

        var refusal = CheckFighter(player, stake, "");
        if (refusal is not null)
        {
            return refusal;
        }

        if (stake < 0 || stake > ColiseumPlugIn.Rules.MaximumStake)
        {
            return "stake";
        }

        target = string.IsNullOrWhiteSpace(target) ? null : target.Trim();
        if (target is not null)
        {
            if (string.Equals(target, character.Name, StringComparison.OrdinalIgnoreCase))
            {
                return "target";
            }

            if (player.GameContext.GetPlayerByCharacterName(target)?.SelectedCharacter is not { } other)
            {
                return "offline";
            }

            target = other.Name;
        }

        var now = DateTime.UtcNow;
        Challenge challenge;
        lock (Sync)
        {
            Prune(now);
            if (Challenges.Any(c => c.Creator == player))
            {
                return "open";
            }

            challenge = new Challenge(Interlocked.Increment(ref lastId), player, character.Name, target, stake, now.AddSeconds(ColiseumPlugIn.Rules.ChallengeSeconds));
            Challenges.Add(challenge);
        }

        await ColiseumPlugIn.AnnounceAsync(player.GameContext, new
        {
            kind = "open",
            id = challenge.Id,
            name = character.Name,
            target,
            stake,
            seconds = ColiseumPlugIn.Rules.ChallengeSeconds,
        }).ConfigureAwait(false);
        return null;
    }

    /// <summary>Takes back the challenge of the player.</summary>
    public static void Cancel(Player player)
    {
        lock (Sync)
        {
            Challenges.RemoveAll(c => c.Creator == player);
        }
    }

    /// <summary>Accepts a challenge and starts the fight.</summary>
    /// <returns>Null on success, or why it can't be accepted.</returns>
    public static async ValueTask<string?> AcceptAsync(Player player, int id)
    {
        if (player.SelectedCharacter is not { } character)
        {
            return "failed";
        }

        Challenge? challenge;
        lock (Sync)
        {
            Prune(DateTime.UtcNow);
            challenge = Challenges.FirstOrDefault(c => c.Id == id);
        }

        if (challenge is null)
        {
            return "gone";
        }

        if (challenge.Creator == player)
        {
            return "own";
        }

        if (challenge.Target is { } target && !string.Equals(target, character.Name, StringComparison.OrdinalIgnoreCase))
        {
            return "notYou";
        }

        if (CheckFighter(player, challenge.Stake, "") is { } refusal)
        {
            return refusal;
        }

        // The daily limits, before the challenge is taken: it stays open for others.
        var sharedIp = await ColiseumRecords.SharedIpAsync(challenge.Creator, player).ConfigureAwait(false);
        if (await ColiseumRecords.RefusalAsync(challenge.Creator, player, sharedIp).ConfigureAwait(false) is { } limit)
        {
            return limit;
        }

        lock (Sync)
        {
            if (!Challenges.Remove(challenge))
            {
                return "gone";
            }
        }

        // The challenge is taken. When its creator can't fight now, it's gone.
        if (CheckFighter(challenge.Creator, challenge.Stake, "enemy") is { } creatorRefusal)
        {
            return creatorRefusal;
        }

        return await StartAsync(challenge.Creator, player, challenge.Stake, sharedIp).ConfigureAwait(false);
    }

    /// <summary>Moves the player into a running fight, to watch it from the edge of the ring.</summary>
    /// <returns>Null on success, or why the player can't watch.</returns>
    public static async ValueTask<string?> WatchAsync(Player player, int number)
    {
        ColiseumContext? fight;
        lock (Sync)
        {
            fight = Fights.FirstOrDefault(f => f.Number == number);
        }

        if (fight is null || fight.IsOver)
        {
            return "over";
        }

        if (CheckFighter(player, 0, "") is { } refusal)
        {
            return refusal;
        }

        if (player.PlayerState.CurrentState == PlayerState.NpcDialogOpened)
        {
            player.OpenedNpc = null;
            await player.PlayerState.TryAdvanceToAsync(PlayerState.EnteredWorld).ConfigureAwait(false);
        }

        if (player.PlayerState.CurrentState != PlayerState.EnteredWorld)
        {
            return "busy";
        }

        if (await fight.TryEnterAsync(player).ConfigureAwait(false) != EnterResult.Success)
        {
            return "full";
        }

        if (player.ShopStorage?.StoreOpen ?? false)
        {
            await new CloseStoreAction().CloseStoreAsync(player).ConfigureAwait(false);
        }

        await player.WarpToAsync(fight.StandGate).ConfigureAwait(false);
        return null;
    }

    /// <summary>Anyone bets on a fighter: of the fight it watches, or of a fight on the board.</summary>
    /// <returns>Null on success, or why the bet wasn't taken.</returns>
    public static ValueTask<string?> BetAsync(Player player, int fightNumber, int side, int amount)
    {
        if (player.CurrentMiniGame is ColiseumContext watched && !watched.Has(player))
        {
            return watched.BetAsync(player, side, amount);
        }

        ColiseumContext? fight;
        lock (Sync)
        {
            fight = Fights.Find(f => f.Number == fightNumber);
        }

        return fight?.BetAsync(player, side, amount) ?? ValueTask.FromResult<string?>("over");
    }

    /// <summary>A spectator goes back to town.</summary>
    public static async ValueTask LeaveAsync(Player player)
    {
        if (player.CurrentMiniGame is ColiseumContext fight && !fight.Has(player))
        {
            await player.WarpToSafezoneAsync().ConfigureAwait(false);
        }
    }

    /// <summary>Forgets a fight which ended.</summary>
    public static void Remove(ColiseumContext fight)
    {
        lock (Sync)
        {
            Fights.Remove(fight);
        }
    }

    private static async ValueTask<string?> StartAsync(Player first, Player second, int stake, string? sharedIp)
    {
        var gameContext = first.GameContext;
        var definition = gameContext.Configuration.MiniGameDefinitions.FirstOrDefault(game => game.Entrance?.Map?.Number == ColiseumContext.MapNumber);
        if (definition?.Entrance is not { Map.IsActive: true })
        {
            return "closed";
        }

        Player[] fighters = [first, second];
        foreach (var fighter in fighters)
        {
            if (fighter.PlayerState.CurrentState == PlayerState.NpcDialogOpened)
            {
                fighter.OpenedNpc = null;
                await fighter.PlayerState.TryAdvanceToAsync(PlayerState.EnteredWorld).ConfigureAwait(false);
            }

            if (fighter.PlayerState.CurrentState != PlayerState.EnteredWorld)
            {
                return fighter == first ? "enemyBusy" : "busy";
            }
        }

        var id = Guid.NewGuid();
        await ColiseumRecords.StartAsync(id, first, second, stake, sharedIp).ConfigureAwait(false);
        var initializer = new MapInitializer(gameContext.Configuration, gameContext.LoggerFactory.CreateLogger<MapInitializer>(), gameContext.DropGenerator, null)
        {
            PlugInManager = gameContext.PlugInManager,
            PathFinderPool = gameContext.PathFinderPool,
        };
        var fight = new ColiseumContext(definition, id, Interlocked.Increment(ref lastId), first, second, stake, ColiseumPlugIn.Rules, initializer);
        if (await fight.TryEnterAsync(first).ConfigureAwait(false) != EnterResult.Success
            || await fight.TryEnterAsync(second).ConfigureAwait(false) != EnterResult.Success)
        {
            await ColiseumRecords.FinishAsync(id, 0, 0, -1, fighters).ConfigureAwait(false);
            await fight.DisposeAsync().ConfigureAwait(false);
            return "failed";
        }

        lock (Sync)
        {
            Fights.Add(fight);

            // Who fights has no open challenge anymore.
            Challenges.RemoveAll(c => c.Creator == first || c.Creator == second);
        }

        foreach (var fighter in fighters)
        {
            if (fighter.Party is { } party)
            {
                await party.KickMySelfAsync(fighter).ConfigureAwait(false);
            }

            if (fighter.ShopStorage?.StoreOpen ?? false)
            {
                await new CloseStoreAction().CloseStoreAsync(fighter).ConfigureAwait(false);
            }

            await fighter.RemoveSummonAsync().ConfigureAwait(false);
        }

        await fight.StartAsync().ConfigureAwait(false);
        await ColiseumPlugIn.AnnounceAsync(gameContext, new
        {
            kind = "start",
            id = fight.Number,
            name = first.SelectedCharacter?.Name,
            target = second.SelectedCharacter?.Name,
            stake,
        }).ConfigureAwait(false);
        return null;
    }

    /// <summary>Whether the player can fight now and pay the stake. The prefix marks the refusals of the other fighter.</summary>
    private static string? CheckFighter(Player player, int stake, string prefix)
    {
        var state = player.PlayerState.CurrentState;
        var free = player.IsAlive
            && player.SelectedCharacter is not null
            && player.CurrentMiniGame is null
            && player.DuelRoom is null
            && player.GuildWarContext is not { State: GuildWarState.Started or GuildWarState.Requested }
            && (state == PlayerState.EnteredWorld || state == PlayerState.NpcDialogOpened);
        if (!free)
        {
            return prefix + (prefix.Length > 0 ? "Busy" : "busy");
        }

        lock (Sync)
        {
            if (Fights.Any(f => f.Has(player)))
            {
                return prefix + (prefix.Length > 0 ? "Busy" : "busy");
            }
        }

        return stake > 0 && (player.Account?.WCoinC ?? 0) < stake ? prefix + (prefix.Length > 0 ? "Wcoin" : "wcoin") : null;
    }

    /// <summary>Drops the challenges which waited too long, or whose creator left. Needs <see cref="Sync"/>.</summary>
    private static void Prune(DateTime now)
    {
        Challenges.RemoveAll(c => c.Until <= now
            || c.Creator.PlayerState.CurrentState.IsDisconnectedOrFinished()
            || c.Creator.SelectedCharacter?.Name != c.Name);
    }

    private sealed record Challenge(int Id, Player Creator, string Name, string? Target, int Stake, DateTime Until);
}
