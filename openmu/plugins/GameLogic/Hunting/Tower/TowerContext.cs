// <copyright file="TowerContext.cs" company="MUnique">
// Licensed under the MIT License. See LICENSE file in the project root for full license information.
// </copyright>

namespace MUnique.OpenMU.GameLogic.Hunting.Tower;

using MUnique.OpenMU.DataModel.Configuration;
using MUnique.OpenMU.DataModel.Entities;
using MUnique.OpenMU.GameLogic.MiniGames;
using MUnique.OpenMU.GameLogic.NPC;
using MUnique.OpenMU.GameLogic.Views.World;
using MUnique.OpenMU.GameLogic.Views;
using MUnique.OpenMU.Pathfinding;
using Microsoft.Extensions.Logging;
using Model = MUnique.OpenMU.Persistence.BasicModel;

/// <summary>
/// One visit of one character to the infinite tower. The character walks from the entrance to the hall, clears
/// the floor there and goes through the gate into the hall of the next floor, until it dies, runs out of time or leaves.
/// </summary>
internal sealed class TowerContext : MiniGameContext
{
    /// <summary>The number of the tower map.</summary>
    public const short MapNumber = 82;

    private static readonly TimeSpan Tick = TimeSpan.FromMilliseconds(250);

    // The hall starts here; the corridor and the entrance are south of it.
    private const byte HallStartY = 153;

    private static readonly (byte StartX, byte StartY, byte EndX, byte EndY) Corridor = (157, 136, 165, 151);
    private static readonly (byte StartX, byte StartY, byte EndX, byte EndY) Gate = (160, 180, 162, 182);
    private static readonly Point Arrival = new(161, 155);

    private readonly Player _player;
    private readonly Character _character;
    private readonly TowerSettings _rules;
    private readonly MapInitializer _spawner;
    private int _remaining;
    private volatile bool _lost;
    private DateTime _deadline;

    public TowerContext(MiniGameDefinition definition, Player player, int floor, TowerSettings rules, MapInitializer mapInitializer)
        : base(new MiniGameMapKey(MapNumber, 0, player.Name), definition, player.GameContext, mapInitializer)
    {
        this._player = player;
        this._character = player.SelectedCharacter!;
        this._rules = rules;
        this._spawner = mapInitializer;
        this.Floor = floor;
        this._deadline = DateTime.UtcNow.AddSeconds(rules.WaitSeconds);
        this.SetTerrain(Gate, true);
    }

    private enum Phase
    {
        Entrance,
        Fight,
        Cleared,
        Lost,
    }

    public int Floor { get; private set; }

    private Phase CurrentPhase { get; set; } = Phase.Entrance;

    private TowerReward? Reward { get; set; }

    private bool IsPlayerInside => this._player.CurrentMiniGame == this && !this._player.PlayerState.CurrentState.IsDisconnectedOrFinished();

    public static bool IsTower(GameMap? map) => map?.Definition.Number == MapNumber;

    /// <summary>The state for the clock of the client.</summary>
    public object GetStatus() => new
    {
        inside = true,
        floor = this.Floor,
        phase = this.CurrentPhase.ToString().ToLowerInvariant(),
        level = TowerMonsters.GetLevel(this._rules, this.Floor),
        boss = TowerMonsters.IsBoss(this._rules, this.Floor),
        remaining = Math.Max(0, Volatile.Read(ref this._remaining)),
        seconds = (int)Math.Max(0, Math.Ceiling((this._deadline - DateTime.UtcNow).TotalSeconds)),
        reward = this.Reward,
    };

    public void Start()
    {
        // The loop outlives the request of the player, so it must not inherit its persistence lock.
        using (ExecutionContext.SuppressFlow())
        {
            _ = Task.Run(this.RunAsync);
        }
    }

    protected override async ValueTask OnObjectAddedToMapAsync((GameMap Map, ILocateable Object) args)
    {
        await base.OnObjectAddedToMapAsync(args).ConfigureAwait(false);
        if (args.Object == this._player)
        {
            await this.SendTerrainAsync(Gate, true).ConfigureAwait(false);
            await TowerPlugIn.SendAsync(this._player, this.GetStatus()).ConfigureAwait(false);
        }
    }

    protected override void OnMonsterDied(object? sender, DeathInformation e)
    {
        base.OnMonsterDied(sender, e);
        if (sender is Monster { SummonedBy: null })
        {
            Interlocked.Decrement(ref this._remaining);
            _ = TowerPlugIn.SendAsync(this._player, this.GetStatus());
        }
    }

    protected override void OnPlayerDied(object? sender, DeathInformation e)
    {
        base.OnPlayerDied(sender, e);
        this._lost = true;
    }

    private async Task RunAsync()
    {
        try
        {
            // The NPCs of the entrance: an instance map doesn't place its spawns by itself.
            await this._spawner.InitializeStateAsync(this.Map).ConfigureAwait(false);
            if (!await this.WaitForAsync(() => this._player.CurrentMap == this.Map && this._player.Position.Y >= HallStartY).ConfigureAwait(false))
            {
                return;
            }

            this.SetTerrain(Corridor, true);
            await this.SendTerrainAsync(Corridor, true).ConfigureAwait(false);
            while (await this.PlayFloorAsync().ConfigureAwait(false))
            {
                this.SetTerrain(Gate, false);
                await this.SendTerrainAsync(Gate, false).ConfigureAwait(false);
                if (!await this.WaitForAsync(() => Contains(Gate, this._player.Position)).ConfigureAwait(false))
                {
                    return;
                }

                this.SetTerrain(Gate, true);
                await this.SendTerrainAsync(Gate, true).ConfigureAwait(false);
                await this._player.InvokeViewPlugInAsync<ITeleportPlugIn>(p => p.ShowTeleportedAsync(Arrival)).ConfigureAwait(false);
                await this._player.MoveAsync(Arrival).ConfigureAwait(false);
                this.Reward = null;
                this.Floor++;
            }
        }
        catch (Exception ex)
        {
            this.Logger.LogError(ex, "{context}: Unexpected error in the tower.", this);
        }
        finally
        {
            // Moves the player to the safezone when it's still here, and releases the map.
            await this.DisposeAsync().ConfigureAwait(false);
        }
    }

    /// <summary>Runs one floor.</summary>
    /// <returns>True, when it was cleared.</returns>
    private async ValueTask<bool> PlayFloorAsync()
    {
        var isBoss = TowerMonsters.IsBoss(this._rules, this.Floor);
        var count = isBoss ? 1 : this._rules.MonsterCount;
        Volatile.Write(ref this._remaining, count);
        this.CurrentPhase = Phase.Fight;
        this._deadline = DateTime.UtcNow.AddSeconds(this._rules.PauseSeconds + this._rules.FloorSeconds);
        await TowerPlugIn.SendAsync(this._player, this.GetStatus()).ConfigureAwait(false);
        await Task.Delay(TimeSpan.FromSeconds(this._rules.PauseSeconds)).ConfigureAwait(false);
        for (var i = 0; i < count && this.IsPlayerInside; i++)
        {
            if (!await this.SpawnAsync(i, isBoss).ConfigureAwait(false))
            {
                Interlocked.Decrement(ref this._remaining);
            }
        }

        var cleared = await this.WaitForAsync(() => Volatile.Read(ref this._remaining) <= 0).ConfigureAwait(false) && !this._lost;
        if (cleared && this._character.CharacterClass is { } characterClass)
        {
            var roll = TowerReward.Roll(this._rules, this.Floor, this.GameContext.Configuration, characterClass, Random.Shared);
            this.Reward = await TowerProgress.ClearAsync(this._player, this._character, this.Floor, roll).ConfigureAwait(false);
            this.Logger.LogInformation("{character} cleared the tower floor {floor}: {wcoin} WCoin, items {items}.", this._character.Name, this.Floor, this.Reward?.WCoin, string.Join(", ", this.Reward?.Items ?? []));
            this.CurrentPhase = Phase.Cleared;
            this._deadline = DateTime.UtcNow.AddSeconds(this._rules.WaitSeconds);
            await TowerPlugIn.SendAsync(this._player, this.GetStatus()).ConfigureAwait(false);
            return true;
        }

        this.CurrentPhase = Phase.Lost;
        await TowerPlugIn.SendAsync(this._player, this.GetStatus()).ConfigureAwait(false);
        if (this._lost)
        {
            // The respawn takes the player out of the tower.
            this._deadline = DateTime.UtcNow.AddSeconds(10);
            while (this.IsPlayerInside && DateTime.UtcNow < this._deadline)
            {
                await Task.Delay(Tick).ConfigureAwait(false);
            }
        }

        return false;
    }

    private async ValueTask<bool> SpawnAsync(int index, bool isBoss)
    {
        // The monsters appear in the north of the hall, away from the arriving player.
        var area = new Model.MonsterSpawnArea
        {
            Id = Guid.NewGuid(),
            MonsterDefinition = TowerMonsters.GetDefinition(this.GameContext.Configuration, this._rules, this.Floor, index),
            GameMap = this.Map.Definition,
            Quantity = 1,
            SpawnTrigger = SpawnTrigger.OnceAtEventStart,
            X1 = (byte)(isBoss ? 160 : 150),
            X2 = (byte)(isBoss ? 162 : 173),
            Y1 = (byte)(isBoss ? 168 : 162),
            Y2 = (byte)(isBoss ? 170 : 177),
        };
        return await this._spawner.InitializeSpawnAsync(index, this.Map, area, null, NullDropGenerator.Instance).ConfigureAwait(false) is not null;
    }

    /// <summary>Waits until the condition is met.</summary>
    /// <returns>False, when the time ran out or the player died or left before.</returns>
    private async ValueTask<bool> WaitForAsync(Func<bool> condition)
    {
        while (this.IsPlayerInside && !this._lost && DateTime.UtcNow < this._deadline)
        {
            if (condition())
            {
                return true;
            }

            await Task.Delay(Tick).ConfigureAwait(false);
        }

        return false;
    }

    private static bool Contains((byte StartX, byte StartY, byte EndX, byte EndY) area, Point point)
        => point.X >= area.StartX && point.X <= area.EndX && point.Y >= area.StartY && point.Y <= area.EndY;

    private void SetTerrain((byte StartX, byte StartY, byte EndX, byte EndY) area, bool blocked)
    {
        for (var x = area.StartX; x <= area.EndX; x++)
        {
            for (var y = area.StartY; y <= area.EndY; y++)
            {
                this.Map.Terrain.ApplyTerrainAttribute(x, y, TerrainAttributeType.Blocked, blocked);
            }
        }
    }

    private ValueTask SendTerrainAsync((byte StartX, byte StartY, byte EndX, byte EndY) area, bool blocked)
        => this._player.InvokeViewPlugInAsync<IChangeTerrainAttributesViewPlugin>(p => p.ChangeAttributesAsync(TerrainAttributeType.Blocked, blocked, [area]));
}
