// <copyright file="KillRankingPlugIn.cs" company="MUnique">
// Licensed under the MIT License. See LICENSE file in the project root for full license information.
// </copyright>

namespace MUnique.OpenMU.GameLogic.Hunting;

using System.Collections.Concurrent;
using System.Runtime.CompilerServices;
using System.Runtime.InteropServices;
using Microsoft.Extensions.Logging;
using MUnique.OpenMU.DataModel;
using MUnique.OpenMU.DataModel.Entities;
using MUnique.OpenMU.GameLogic.NPC;
using MUnique.OpenMU.GameLogic.PlugIns;
using MUnique.OpenMU.PlugIns;
using Npgsql;

/// <summary>
/// Records the kills of the PK and boss boards (`mu_plugins.pk_kill`, `mu_plugins.boss_kill`). A boss which gives
/// points counts for, and drops to, the character which dealt it the most damage.
/// </summary>
[PlugIn]
[Guid("9bf63036-fe8e-4641-9ab4-8c4edf9f2d37")]
[Display(Name = "MekkaMU PK and boss rankings", Description = "Counts player kills which raise the PK level, and boss kills with configurable points for the character which dealt the most damage. That character also owns the boss drop.")]
public sealed class KillRankingPlugIn : IPlayerKillCountedPlugIn, IAttackableGotHitPlugIn, IMonsterDropOwnerPlugIn, IAttackableGotKilledPlugIn, IMonsterItemDropPlugIn, ISupportCustomConfiguration<KillRankingSettings>, ISupportDefaultCustomConfiguration
{
    public KillRankingSettings? Configuration { get; set; }

    public object CreateDefaultConfig() => new KillRankingSettings();

    public ValueTask PlayerKillCountedAsync(Player killer, Player killed)
    {
        if (IsRanked(killer) && IsRanked(killed))
        {
            Record(killer, "SELECT mu_plugins.record_pk(@killer,@victim)", cmd =>
            {
                cmd.Parameters.AddWithValue("killer", killer.SelectedCharacter!.Id);
                cmd.Parameters.AddWithValue("victim", killed.SelectedCharacter!.Id);
            });
        }

        return ValueTask.CompletedTask;
    }

    // The damage of each player on each living boss which gives points. The boss board credits the
    // character with the most damage, without sharing it with the party. A boss loses its entry when it dies;
    // the weak table also lets go of event bosses which leave without dying.
    private readonly ConditionalWeakTable<Monster, ConcurrentDictionary<Guid, Damage>> _damage = new();

    public void AttackableGotHit(IAttackable attackable, IAttacker attacker, HitInfo hitInfo)
    {
        if (hitInfo.TotalDamage > 0 && this.PointsFor(attackable) > 0
            && attacker.GetResponsiblePlayer() is { } player && IsRanked(player))
        {
            this._damage.GetValue((Monster)attackable, _ => new())
                .AddOrUpdate(player.SelectedCharacter!.Id, new Damage(player, hitInfo.TotalDamage), (_, total) => total with { Amount = total.Amount + hitInfo.TotalDamage });
        }
    }

    // The killer keeps the drop when the top damage dealer left the map or switched the character.
    public void ChooseDropOwner(IAttackable killed, MonsterDropOwnerArgs args)
    {
        if (killed is not Monster monster || !this._damage.TryGetValue(monster, out var damage) || damage.IsEmpty)
        {
            return;
        }

        var (character, top) = damage.MaxBy(entry => entry.Value.Amount);
        if (top.Player.SelectedCharacter?.Id == character && top.Player.CurrentMap == monster.CurrentMap
            && top.Player.PlayerState.CurrentState == PlayerState.EnteredWorld)
        {
            args.Owner = top.Player;
        }
    }

    public ValueTask AttackableGotKilledAsync(IAttackable killed, IAttacker? killer)
    {
        if (killed is not Monster monster || !this._damage.TryGetValue(monster, out var damage) || !this._damage.Remove(monster) || damage.IsEmpty
            || killer.GetResponsiblePlayer() is not { } player)
        {
            return ValueTask.CompletedTask;
        }

        var points = this.PointsFor(monster);
        var top = damage.MaxBy(entry => entry.Value.Amount).Key;
        Record(player, "SELECT mu_plugins.record_boss_kill(@killer,@monster,@map,@points)", cmd =>
        {
            cmd.Parameters.AddWithValue("killer", top);
            cmd.Parameters.AddWithValue("monster", monster.Definition.Number);
            cmd.Parameters.AddWithValue("map", (short)monster.CurrentMap.MapId);
            cmd.Parameters.AddWithValue("points", points);
        });
        return ValueTask.CompletedTask;
    }

    /// <summary>A weapon a boss of the board drops always has its skill (owner, 22 December 2026).</summary>
    public void ItemDropping(AttackableNpcBase monster, Player killer, Item item, System.ComponentModel.CancelEventArgs eventArgs)
    {
        if (!item.HasSkill && this.PointsFor(monster) > 0 && item.CanHaveSkill())
        {
            item.HasSkill = true;
        }
    }

    private int PointsFor(IAttackable attackable)
        => attackable is Monster { SummonedBy: null, CurrentMap: { } map } monster && !Tower.TowerContext.IsTower(map)
            ? (this.Configuration ?? new KillRankingSettings()).PointsFor(monster.Definition.Number, map.MapId)
            : 0;

    private static bool IsRanked(Player player) => player.Account is { IsBot: false } && player.SelectedCharacter is not null;

    // The kill doesn't wait for the database. A failed write loses one entry and is logged.
    private static void Record(Player player, string query, Action<NpgsqlCommand> bind)
    {
        _ = Task.Run(async () =>
        {
            try
            {
                await using var db = new NpgsqlConnection(PlaytimeRewardsPlugIn.ConnectionString.Value);
                await db.OpenAsync().ConfigureAwait(false);
                await using var cmd = new NpgsqlCommand(query, db);
                bind(cmd);
                await cmd.ExecuteNonQueryAsync().ConfigureAwait(false);
            }
            catch (Exception ex)
            {
                player.Logger.LogError(ex, "Could not record a ranking kill: {query}", query);
            }
        });
    }

    private sealed record Damage(Player Player, long Amount);
}
