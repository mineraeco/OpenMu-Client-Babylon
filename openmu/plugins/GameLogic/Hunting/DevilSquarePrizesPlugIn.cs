// <copyright file="DevilSquarePrizesPlugIn.cs" company="MUnique">
// Licensed under the MIT License. See LICENSE file in the project root for full license information.
// </copyright>

namespace MUnique.OpenMU.GameLogic.Hunting;

using System.Runtime.InteropServices;
using Microsoft.Extensions.Logging;
using MUnique.OpenMU.GameLogic.MiniGames;
using MUnique.OpenMU.GameLogic.NPC;
using MUnique.OpenMU.GameLogic.PlugIns;
using MUnique.OpenMU.Persistence;
using MUnique.OpenMU.PlugIns;
using Npgsql;

/// <summary>
/// The bosses of the Devil Square drop jewels, and the three best scores of a round win WCoin
/// (`mu_plugins.grant_event_wcoin`, applied when the shop opens).
/// </summary>
[PlugIn]
[Guid("9a1701c6-4af4-4e5a-96cd-6d03996d2a3b")]
[Display(Name = "MekkaMU Devil Square prizes", Description = "Jewels from the Devil Square bosses and WCoin for the three best scores of each round.")]
public sealed class DevilSquarePrizesPlugIn : IAttackableGotKilledPlugIn, IMiniGameEndedPlugIn, ISupportCustomConfiguration<DevilSquareSettings>, ISupportDefaultCustomConfiguration
{
    public DevilSquareSettings? Configuration { get; set; }

    public object CreateDefaultConfig() => new DevilSquareSettings();

    public async ValueTask AttackableGotKilledAsync(IAttackable killed, IAttacker? killer)
    {
        var settings = this.Configuration ??= new DevilSquareSettings();
        if (killed is not Monster { SummonedBy: null } monster || killer.GetResponsiblePlayer() is not { } player
            || player.CurrentMiniGame is not DevilSquareContext square || square.Map != monster.CurrentMap
            || !settings.Bosses.Contains(monster.Definition.Number) || settings.Jewels.Length == 0)
        {
            return;
        }

        for (var i = 0; i < settings.BossJewelCount; i++)
        {
            var jewel = settings.Jewels[Random.Shared.Next(settings.Jewels.Length)];
            await DropAsync(monster, player, (byte)jewel[0], jewel[1]).ConfigureAwait(false);
        }
    }

    public async ValueTask MiniGameEndedAsync(MiniGameContext miniGame, Player? winner, IReadOnlyCollection<Player> finishers)
    {
        if (miniGame is not DevilSquareContext square || miniGame.StartedUtc is not { } started)
        {
            return;
        }

        var settings = this.Configuration ??= new DevilSquareSettings();
        foreach (var (player, rank, score) in square.Ranking)
        {
            if (rank > settings.RankWCoin.Length || score < settings.MinimumScore || player.Account is not { } account
                || player.SelectedCharacter is not { } character)
            {
                continue;
            }

            var amount = settings.RankWCoin[rank - 1];
            try
            {
                await using var db = new NpgsqlConnection(PlaytimeRewardsPlugIn.ConnectionString.Value);
                await db.OpenAsync().ConfigureAwait(false);
                await using var cmd = new NpgsqlCommand("SELECT mu_plugins.grant_event_wcoin(@account,@amount,@reason,@reference)", db);
                cmd.Parameters.AddWithValue("account", account.GetId());
                cmd.Parameters.AddWithValue("amount", amount);
                cmd.Parameters.AddWithValue("reason", $"Devil Square {square.Definition.GameLevel} rank {rank}");
                cmd.Parameters.AddWithValue("reference", $"devil-square/{character.Id}/{started.Ticks}");
                if (await cmd.ExecuteScalarAsync().ConfigureAwait(false) is true)
                {
                    await player.ShowLocalizedBlueMessageAsync(nameof(Properties.PlayerMessage.DevilSquareWCoinRewardFormat), rank, amount).ConfigureAwait(false);
                }
            }
            catch (Exception ex)
            {
                player.Logger.LogError(ex, "Couldn't grant the Devil Square WCoin of rank {rank} to {player}.", rank, player);
            }
        }
    }

    /// <summary>Drops one item of the group and number for the player's party, as a monster drop.</summary>
    internal static async ValueTask DropAsync(Monster monster, Player player, byte group, short number)
    {
        var definition = player.GameContext.Configuration.Items.FirstOrDefault(i => i.Group == group && i.Number == number && i.IsActive);
        if (definition is null)
        {
            return;
        }

        var item = new TemporaryItem { Definition = definition };
        item.Durability = item.GetMaximumDurabilityOfOnePiece();
        IEnumerable<object> owners = player.Party?.PartyList.AsEnumerable() ?? [player];
        var drop = new DroppedItem(item, monster.Position, monster.CurrentMap, null, owners);
        await monster.CurrentMap.AddAsync(drop).ConfigureAwait(false);
        await player.GameContext.PlugInManager.NotifyPlugInsAsync<IMonsterItemDroppedPlugIn>(
            p => p.MonsterItemDroppedAsync(monster, player, drop), player.Logger).ConfigureAwait(false);
    }
}
