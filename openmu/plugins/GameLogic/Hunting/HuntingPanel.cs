// <copyright file="HuntingPanel.cs" company="MUnique">
// Licensed under the MIT License. See LICENSE file in the project root for full license information.
// </copyright>

namespace MUnique.OpenMU.GameLogic.Hunting;

using System.Text.Json;
using System.Text.Json.Nodes;
using MUnique.OpenMU.GameLogic.WaitingItems;
using MUnique.OpenMU.GameLogic.NPC;
using MUnique.OpenMU.GameLogic.Attributes;
using MUnique.OpenMU.GameLogic.Views.Modules;
using MUnique.OpenMU.Persistence;
using Npgsql;
using MUnique.OpenMU.DataModel.Entities;
using MUnique.OpenMU.GameLogic.CashShop;
using MUnique.OpenMU.GameLogic.MiniGames;
using MUnique.OpenMU.GameLogic.Hunting.Achievements;
using MUnique.OpenMU.GameLogic.Hunting.Casino;
using MUnique.OpenMU.GameLogic.Hunting.Coliseum;
using MUnique.OpenMU.GameLogic.Hunting.GensWar;
using MUnique.OpenMU.GameLogic.Hunting.Tower;

/// <summary>Account-bound playtime actions and the monster levels from this channel's configuration.</summary>
internal static class HuntingPanel
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);
    private static readonly HashSet<short> Bosses =
    [
        18, 25, 38, 43, 44, 49, 53, 54, 59, 63, 66, 77, 78, 79, 80, 81, 82, 83, 135,
        161, 181, 189, 197, 267, 275, 295, 309, 338, 340, 349, 361, 362, 363, 364, 459,
        504, 505, 506, 507, 508, 509, 510, 511, 520, 521, 522, 529, 530, 531, 561,
    ];

    public static async ValueTask HandleAsync(Player player, ReadOnlyMemory<byte> payload)
    {
        if (player.Account is not { } account ||
            player.SelectedCharacter is not { } actor || payload.Length > 192) return;
        Request? req;
        try { req = JsonSerializer.Deserialize<Request>(payload.Span, Json); }
        catch (JsonException) { return; }
        if (req is null || (req.Op is not ("rewards" or "casinoSpin" or "bichoBet" or "loanPay" or "vaultTabs" or "vaultTab" or "jewelGroup" or "talisman" or "combatPower" or "gensWar" or "towerEnter" or "coliseum" or "coliseumOpen" or "coliseumCancel" or "coliseumAccept" or "coliseumWatch") && player.PlayerState.CurrentState != PlayerState.EnteredWorld)) return;
        object response;
        if (req.Op == "target")
        {
            var monster = player.CurrentMap?.GetObject(req.Target) as Monster;
            var target = monster is not null && monster.Observers.Contains(player)
                ? new { type = monster.Definition.Number, level = (int)monster.Attributes[Stats.Level], hp = monster.Health,
                    max = monster.SpawnArea.MaximumHealthOverride ?? (int)monster.Attributes[Stats.MaximumHealth], boss = Bosses.Contains(monster.Definition.Number) }
                : null;
            response = new { req.Id, target };
        }
        else if (req.Op == "combatPower")
        {
            await using var db = new NpgsqlConnection(PlaytimeRewardsPlugIn.ConnectionString.Value);
            await db.OpenAsync().ConfigureAwait(false);
            await using var cmd = new NpgsqlCommand("SELECT mu_plugins.character_combat_power(@actor)", db);
            cmd.Parameters.AddWithValue("actor", actor.Id);
            var cp = await cmd.ExecuteScalarAsync().ConfigureAwait(false) as double?;
            response = new { req.Id, cp };
        }
        else if (req.Op is "ranking" or "combatRanking")
        {
            await using var db = new NpgsqlConnection(PlaytimeRewardsPlugIn.ConnectionString.Value);
            await db.OpenAsync().ConfigureAwait(false);
            var isCombat = req.Op == "combatRanking";
            var query = isCombat ? "SELECT mu_plugins.combat_leaderboard(@actor,@classes)::text"
                : "SELECT mu_plugins.character_leaderboard(@actor,@classes,@level,@master,@resets)::text";
            await using var cmd = new NpgsqlCommand(query, db);
            cmd.Parameters.AddWithValue("actor", actor.Id);
            cmd.Parameters.AddWithValue("classes", req.Classes?.Select(number => (short)number).ToArray() ?? Array.Empty<short>());
            if (!isCombat)
            {
                cmd.Parameters.AddWithValue("level", Stats.Level.Id);
                cmd.Parameters.AddWithValue("master", Stats.MasterLevel.Id);
                cmd.Parameters.AddWithValue("resets", Stats.Resets.Id);
            }
            var board = JsonNode.Parse((string)(await cmd.ExecuteScalarAsync().ConfigureAwait(false))!)!.AsObject();
            board["id"] = req.Id;
            response = board;
        }
        else if (req.Op is "pkRanking" or "bossRanking")
        {
            await using var db = new NpgsqlConnection(PlaytimeRewardsPlugIn.ConnectionString.Value);
            await db.OpenAsync().ConfigureAwait(false);
            await using var cmd = new NpgsqlCommand(req.Op == "pkRanking"
                ? "SELECT mu_plugins.pk_leaderboard(@actor,@weekly)::text"
                : "SELECT mu_plugins.boss_leaderboard(@actor,@weekly)::text", db);
            cmd.Parameters.AddWithValue("actor", actor.Id);
            cmd.Parameters.AddWithValue("weekly", req.Weekly);
            var board = JsonNode.Parse((string)(await cmd.ExecuteScalarAsync().ConfigureAwait(false))!)!.AsObject();
            board["id"] = req.Id;
            response = board;
        }
        else if (req.Op == "gensWar")
        {
            var board = await GensWarPlugIn.BoardAsync(actor.Id).ConfigureAwait(false);
            response = new { req.Id, gensWar = board };
        }
        else if (req.Op == "towerRanking")
        {
            var board = await TowerProgress.GetLeaderboardAsync(actor.Id, req.Party).ConfigureAwait(false);
            board["id"] = req.Id;
            response = board;
        }
        else if (req.Op == "casinoSpin")
        {
            response = new { req.Id, casino = await MossCasinoPlugIn.SpinAsync(player, req.Count).ConfigureAwait(false) };
        }
        else if (req.Op == "dyes")
        {
            response = new { req.Id, dyes = await Dyes.DyeBoard.StateAsync(player).ConfigureAwait(false) };
        }
        else if (req.Op == "dye")
        {
            response = new { req.Id, dye = await Dyes.DyeBoard.ChooseAsync(player, req.Kind, req.Count).ConfigureAwait(false) };
        }
        else if (req.Op == "bichoBet")
        {
            response = new { req.Id, bichoBet = await Bicho.BichoPlugIn.BetAsync(player, req.Challenge, req.Stake).ConfigureAwait(false) };
        }
        else if (req.Op == "loanPay")
        {
            response = new { req.Id, loanPay = await Loans.LoanPlugIn.PayAsync(player, req.Key, req.Stake).ConfigureAwait(false) };
        }
        else if (req.Op == "vaultTabs")
        {
            response = new { req.Id, vaultTabs = await Vault.VaultTabs.StateAsync(player).ConfigureAwait(false) };
        }
        else if (req.Op == "vaultTab")
        {
            var refusal = await Vault.VaultTabs.SwitchAsync(player, req.Count).ConfigureAwait(false);
            response = new { req.Id, vaultTabs = await Vault.VaultTabs.StateAsync(player).ConfigureAwait(false), refusal };
        }
        else if (req.Op == "talisman")
        {
            response = new { req.Id, talisman = await TalismanStacks.ChangeAsync(player, req.Kind, req.Count).ConfigureAwait(false) };
        }
        else if (req.Op == "jewelGroup")
        {
            response = new { req.Id, jewelGroup = await JewelGrouping.GroupAsync(player, req.Kind).ConfigureAwait(false) };
        }
        else if (req.Op == "towerEnter")
        {
            response = new { req.Id, refusal = await TowerPlugIn.EnterAsync(player, req.Party).ConfigureAwait(false) };
        }
        else if (req.Op == "coliseumBet")
        {
            response = new { req.Id, refusal = await ColiseumBoard.BetAsync(player, req.Challenge, req.Side, req.Stake).ConfigureAwait(false), bet = true };
        }
        else if (req.Op == "coliseumLeave")
        {
            await ColiseumBoard.LeaveAsync(player).ConfigureAwait(false);
            response = new { req.Id, refusal = (string?)null, bet = true };
        }
        else if (req.Op == "coliseumRanking")
        {
            var board = await ColiseumRecords.GetLeaderboardAsync(actor.Id, req.Weekly).ConfigureAwait(false);
            board["id"] = req.Id;
            response = board;
        }
        else if (req.Op is "coliseum" or "coliseumOpen" or "coliseumCancel" or "coliseumAccept" or "coliseumWatch")
        {
            string? refusal = null;
            if (req.Op == "coliseumOpen") refusal = await ColiseumBoard.OpenAsync(player, req.Stake, req.Name).ConfigureAwait(false);
            else if (req.Op == "coliseumAccept") refusal = await ColiseumBoard.AcceptAsync(player, req.Challenge).ConfigureAwait(false);
            else if (req.Op == "coliseumCancel") ColiseumBoard.Cancel(player);
            else if (req.Op == "coliseumWatch") refusal = await ColiseumBoard.WatchAsync(player, req.Challenge).ConfigureAwait(false);
            response = new { req.Id, refusal, board = ColiseumBoard.GetBoard(player) };
        }
        else if (req.Op == "spots")
        {
            response = new { req.Id, spots = HuntingSpots.List(player) };
        }
        else if (req.Op == "spotRoute")
        {
            var (ok, warp) = await HuntingSpots.RouteAsync(player, req.Map, req.X, req.Y).ConfigureAwait(false);
            response = new { req.Id, ok, warp };
        }
        else if (req.Op == "favorites")
        {
            response = new { req.Id, favorites = await CharacterFavorites.ListAsync(actor.Id).ConfigureAwait(false) };
        }
        else if (req.Op == "favorite" && CharacterFavorites.IsKind(req.Kind))
        {
            await CharacterFavorites.SetAsync(actor.Id, req.Kind!, req.Key, req.On).ConfigureAwait(false);
            response = new { req.Id, favorites = await CharacterFavorites.ListAsync(actor.Id).ConfigureAwait(false) };
        }
        else if (req.Op == "achievements")
        {
            response = new { req.Id, achievements = await AchievementBoard.StateAsync(player).ConfigureAwait(false) };
        }
        else if (req.Op is "achievementClaim" or "achievementTitle")
        {
            var refusal = req.Op == "achievementClaim"
                ? await AchievementBoard.ClaimAsync(player, req.Achievement, req.Star).ConfigureAwait(false)
                : await AchievementBoard.SetTitleAsync(player, req.Achievement).ConfigureAwait(false);
            response = new { req.Id, refusal, achievements = await AchievementBoard.StateAsync(player).ConfigureAwait(false) };
        }
        else if (req.Op == "titles")
        {
            response = new { req.Id, titles = AchievementBoard.Titles(player, req.Names ?? []), gens = GensWarPlugIn.GensOf(player, req.Names ?? []), dyes = await Dyes.DyeBoard.DyesOfAsync(req.Names ?? []).ConfigureAwait(false) };
        }
        else if (req.Op == "miniGame")
        {
            response = new { req.Id, game = MiniGameStatus(player) };
        }
        else if (req.Op == "guildRanking")
        {
            await using var db = new NpgsqlConnection(PlaytimeRewardsPlugIn.ConnectionString.Value);
            await db.OpenAsync().ConfigureAwait(false);
            await using var cmd = new NpgsqlCommand("SELECT mu_plugins.guild_leaderboard()::text", db);
            var board = JsonNode.Parse((string)(await cmd.ExecuteScalarAsync().ConfigureAwait(false))!)!.AsObject();
            board["id"] = req.Id;
            response = board;
        }
        else if (req.Op == "rewards" && req.Milestone is (>= -7 and <= 0) or 30 or 60 or 120 or 240 or 600)
        {
            var rewards = await player.RunPersistenceExclusiveAsync(async () =>
            {
                if (player.SelectedCharacter != actor || player.ShopStorage is not { } storage) return null;
                await using var db = new NpgsqlConnection(PlaytimeRewardsPlugIn.ConnectionString.Value);
                await db.OpenAsync().ConfigureAwait(false);
                await using var cmd = new NpgsqlCommand("SELECT mu_plugins.play_rewards(@account,@actor,@step,@gem)::text", db);
                cmd.Parameters.AddWithValue("account", account.GetId());
                cmd.Parameters.AddWithValue("actor", actor.Id);
                cmd.Parameters.AddWithValue("step", req.Milestone);
                cmd.Parameters.AddWithValue("gem", req.Gem ?? string.Empty);
                var status = JsonNode.Parse((string)(await cmd.ExecuteScalarAsync().ConfigureAwait(false))!)!.AsObject();
                var pending = status["pending"]?.Deserialize<Guid[]>() ?? [];
                // The HUD also polls during NPC interactions and trades. Defer delivery
                // while another operation owns the inventory, but still return the clock.
                var state = player.PlayerState.CurrentState;
                if (state != PlayerState.EnteredWorld && state != PlayerState.NpcDialogOpened)
                {
                    status["pending"] = pending.Length + (status["zenBox"] is null ? 0 : 1);
                    status.Remove("zenBox");
                    return status;
                }

                if (pending.Length > 0)
                {
                    using var guard = await storage.StoreLock.LockAsync().ConfigureAwait(false);
                    await player.PersistenceContext.LoadQueuedRewardsAsync(actor, pending, player.GameContext.Configuration.Items).ConfigureAwait(false);
                    await player.DeliverWaitingItemsAsync().ConfigureAwait(false);
                    if (!await player.SaveProgressAsync().ConfigureAwait(false))
                        throw new InvalidOperationException("Failed to persist the reward delivery.");
                }

                var zenPending = false;
                if (status["zenBox"]?.GetValue<string>() is { } boxId)
                {
                    using var loader = player.GameContext.PersistenceContextProvider.CreateNewTypedContext(typeof(ItemStorage), true, player.GameContext.Configuration);
                    if (await loader.GetByIdAsync<ItemStorage>(Guid.Parse(boxId)).ConfigureAwait(false) is { Money: > 0 } box)
                    {
                        zenPending = true;
                        if ((long)player.Money + box.Money <= player.GameContext.Configuration.MaximumInventoryMoney)
                        {
                            loader.Detach(box);
                            player.PersistenceContext.Attach(box);
                            player.Money += box.Money;
                            await player.PersistenceContext.DeleteAsync(box).ConfigureAwait(false);
                            if (!await player.SaveProgressAsync().ConfigureAwait(false))
                                throw new InvalidOperationException("Failed to deliver the login Zen reward.");
                            zenPending = false;
                        }
                    }
                }

                if (req.Milestone == 600) await player.ApplyPendingCashShopCoinGrantsAsync().ConfigureAwait(false);
                status.Remove("zenBox");
                status["pending"] = actor.WaitingItems.Count(w => pending.Contains(w.GetId())) + (zenPending ? 1 : 0);
                return status;
            }).ConfigureAwait(false);
            response = new { req.Id, rewards };
        }
        else return;
        var reply = JsonSerializer.SerializeToUtf8Bytes(response, Json);
        await player.InvokeViewPlugInAsync<IModulePacketViewPlugIn>(view => view.SendModulePacketAsync("hero", reply)).ConfigureAwait(false);
    }

    /// <summary>
    /// The clock of the mini game the character is in: the time until the start or the end, the wave and,
    /// in the Devil Square, the scores of this round.
    /// </summary>
    private static object? MiniGameStatus(Player player)
    {
        if (player.CurrentMiniGame is not { } game || player.CurrentMap != game.Map)
        {
            return null;
        }

        var now = DateTime.UtcNow;
        var started = game.StartedUtc;
        var waves = game.Definition.SpawnWaves.Select(w => w.StartTime).Distinct().Order().ToList();
        var elapsed = started is { } at ? now - at : (TimeSpan?)null;
        var wave = elapsed is { } e ? waves.Count(start => start <= e) : 0;
        int? startsIn = game.PlannedStartUtc is { } planned ? (int)Math.Max(0, Math.Ceiling((planned - now).TotalSeconds)) : null;
        int? endsIn = started is { } begin ? (int)Math.Max(0, Math.Ceiling((begin + game.Definition.GameDuration - now).TotalSeconds)) : null;
        var scores = game is DevilSquareContext square
            ? square.GetScores().Take(10).Select((entry, index) => new { name = entry.Name, score = entry.Score, rank = index + 1 }).ToList()
            : null;
        return new
        {
            type = (int)game.Definition.Type,
            state = game.State.ToString(),
            startsIn,
            endsIn,
            wave,
            waves = waves.Count,
            score = (game as DevilSquareContext)?.GetScore(player),
            scores,
        };
    }

    private sealed record Request(int Id, string Op, int Milestone, string? Gem, ushort Target, List<byte>? Classes, bool Weekly, short Map, byte X, byte Y, string? Kind, string? Key, bool On, int Stake, string? Name, int Challenge, int Side, bool Party, string? Achievement, int Star, List<string>? Names, int Count);
}
