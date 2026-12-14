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
/// One visit to the infinite tower, of one character or of a party. The players walk from the entrance to the
/// hall, clear the floor there and go through the gate into a room picked at random for the next floor, until they
/// lose, run out of time or leave. In the party tower a member who dies waits in the entrance and joins the next floor.
/// </summary>
internal sealed class TowerContext : MiniGameContext
{
    /// <summary>The number of the tower map.</summary>
    public const short MapNumber = 82;

    private static readonly TimeSpan Tick = TimeSpan.FromMilliseconds(250);

    // How long the party waits for its last members once the first one walked into the hall.
    private static readonly TimeSpan GatherTime = TimeSpan.FromSeconds(15);

    // A monster appears at least this far from where the players arrive; a boss further.
    private const double SpawnDistance = 7;
    private const double BossDistance = 12;

    private static readonly (byte StartX, byte StartY, byte EndX, byte EndY) Corridor = (157, 136, 165, 151);

    private readonly List<Member> _members;
    private readonly TowerSettings _rules;
    private readonly MapInitializer _spawner;
    private readonly List<NonPlayerCharacter> _traps = [];
    private int _remaining;
    private volatile bool _lost;
    private volatile bool _ending;
    private bool _corridorClosed;
    private TowerRoom? _openGate;
    private DateTime _deadline;

    public TowerContext(MiniGameDefinition definition, IReadOnlyList<Player> players, int floor, TowerSettings rules, MapInitializer mapInitializer, bool isParty)
        : base(new MiniGameMapKey(MapNumber, 0, (isParty ? "party:" : string.Empty) + players[0].Name), definition, players[0].GameContext, mapInitializer)
    {
        this._members = players.Select(player => new Member(player, player.SelectedCharacter!)).ToList();
        this._rules = rules;
        this._spawner = mapInitializer;
        this.IsParty = isParty;
        this.Floor = floor;
        this._deadline = DateTime.UtcNow.AddSeconds(rules.WaitSeconds);
        foreach (var room in TowerRooms.All)
        {
            this.SetTerrain(room.Gate, true);
        }
    }

    private enum Phase
    {
        Entrance,
        Fight,
        Cleared,
        Lost,
    }

    public int Floor { get; private set; }

    /// <summary>Gets a value indicating whether this is the party tower, with its own floors and ranking.</summary>
    public bool IsParty { get; }

    /// <summary>Gets a value indicating whether the visit is over, so that a death doesn't keep a player in the tower any more.</summary>
    public bool IsEnding => this._ending;

    private TowerRoom Room { get; set; } = TowerRooms.First;

    private Phase CurrentPhase { get; set; } = Phase.Entrance;

    private IEnumerable<Member> Inside => this._members.Where(member => member.Player.CurrentMiniGame == this && !member.Player.PlayerState.CurrentState.IsDisconnectedOrFinished());

    /// <summary>Gets the members which can fight right now: alive and in the room of the floor.</summary>
    private IEnumerable<Member> Fighters => this.Inside.Where(member => member.Player.IsAlive && member.Player.CurrentMap == this.Map && this.Room.Contains(member.Player.Position));

    public static bool IsTower(GameMap? map) => map?.Definition.Number == MapNumber;

    /// <summary>The state for the clock of the client.</summary>
    public object GetStatus(Player player) => new
    {
        inside = true,
        party = this.IsParty,
        members = this.Inside.Count(),
        floor = this.Floor,
        room = this.Room.Name,
        phase = this.CurrentPhase.ToString().ToLowerInvariant(),
        level = TowerMonsters.GetLevel(this._rules, this.Floor),
        boss = TowerMonsters.IsBoss(this._rules, this.Floor),
        remaining = Math.Max(0, Volatile.Read(ref this._remaining)),
        seconds = (int)Math.Max(0, Math.Ceiling((this._deadline - DateTime.UtcNow).TotalSeconds)),
        reward = this._members.FirstOrDefault(member => member.Player == player)?.Reward,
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
        if (args.Object is Player player && this._members.Any(member => member.Player == player))
        {
            await this.SendTerrainAsync(player).ConfigureAwait(false);
            await TowerPlugIn.SendAsync(player, this.GetStatus(player)).ConfigureAwait(false);
        }
    }

    protected override void OnMonsterDied(object? sender, DeathInformation e)
    {
        base.OnMonsterDied(sender, e);
        if (sender is Monster { SummonedBy: null })
        {
            Interlocked.Decrement(ref this._remaining);
            _ = this.BroadcastAsync();
        }
    }

    protected override void OnPlayerDied(object? sender, DeathInformation e)
    {
        base.OnPlayerDied(sender, e);

        // A party member waits in the entrance; the party loses when nobody is left in the room.
        if (!this.IsParty)
        {
            this._lost = true;
        }
    }

    private async Task RunAsync()
    {
        try
        {
            // The NPCs of the entrance: an instance map doesn't place its spawns by itself.
            await this._spawner.InitializeStateAsync(this.Map).ConfigureAwait(false);
            if (!await this.WaitForAsync(() => this.Inside.Any(member => member.Player.CurrentMap == this.Map && this.Room.Contains(member.Player.Position))).ConfigureAwait(false))
            {
                return;
            }

            if (this.IsParty)
            {
                var gathered = DateTime.UtcNow + GatherTime;
                await this.WaitForAsync(() => DateTime.UtcNow >= gathered || this.Inside.All(member => this.Room.Contains(member.Player.Position))).ConfigureAwait(false);
            }

            this.SetTerrain(Corridor, true);
            this._corridorClosed = true;
            await this.SendTerrainToAllAsync().ConfigureAwait(false);
            await this.GatherAsync().ConfigureAwait(false);
            while (await this.PlayFloorAsync().ConfigureAwait(false))
            {
                var room = this.Room;
                await this.SetGateAsync(room).ConfigureAwait(false);
                if (!await this.WaitForAsync(() => this.Inside.Any(member => member.Player.IsAlive && Contains(room.Gate, member.Player.Position))).ConfigureAwait(false))
                {
                    return;
                }

                await this.SetGateAsync(null).ConfigureAwait(false);
                await this.RemoveTrapsAsync().ConfigureAwait(false);
                this.Room = TowerRooms.PickNext(room, Random.Shared);
                this.Floor++;
                foreach (var member in this._members)
                {
                    member.Reward = null;
                }

                await this.GatherAsync().ConfigureAwait(false);
            }
        }
        catch (Exception ex)
        {
            this.Logger.LogError(ex, "{context}: Unexpected error in the tower.", this);
        }
        finally
        {
            this._ending = true;
            await this.RemoveTrapsAsync().ConfigureAwait(false);

            // Moves the players to the safezone when they're still here, and releases the map.
            await this.DisposeAsync().ConfigureAwait(false);
        }
    }

    /// <summary>Opens the gate of the room, or closes the open one.</summary>
    private async ValueTask SetGateAsync(TowerRoom? room)
    {
        if (this._openGate is { } open)
        {
            this.SetTerrain(open.Gate, true);
        }

        this._openGate = room;
        if (room is not null)
        {
            this.SetTerrain(room.Gate, false);
        }

        await this.SendTerrainToAllAsync().ConfigureAwait(false);
    }

    /// <summary>Brings every member which is alive and not in the room of the floor to its arrival.</summary>
    private async ValueTask GatherAsync()
    {
        foreach (var member in this.Inside.ToList())
        {
            var player = member.Player;
            if (player.IsAlive && player.CurrentMap == this.Map && !this.Room.Contains(player.Position))
            {
                await player.InvokeViewPlugInAsync<ITeleportPlugIn>(p => p.ShowTeleportedAsync(this.Room.Arrival)).ConfigureAwait(false);
                await player.MoveAsync(this.Room.Arrival).ConfigureAwait(false);
            }
        }
    }

    /// <summary>Runs one floor.</summary>
    /// <returns>True, when it was cleared.</returns>
    private async ValueTask<bool> PlayFloorAsync()
    {
        var isBoss = TowerMonsters.IsBoss(this._rules, this.Floor);
        var extra = this.IsParty ? Math.Max(0, this.Inside.Count() - 1) : 0;
        var count = isBoss ? 1 : this._rules.MonsterCount + (extra * this._rules.PartyMonstersPerMember);
        var definition = TowerMonsters.GetDefinition(this.GameContext.Configuration, this._rules, this.Floor, 100 + (extra * this._rules.PartyHealthPercentPerMember));
        Volatile.Write(ref this._remaining, count);
        this.CurrentPhase = Phase.Fight;
        this._deadline = DateTime.UtcNow.AddSeconds(this._rules.PauseSeconds + this._rules.FloorSeconds);
        await this.BroadcastAsync().ConfigureAwait(false);
        await Task.Delay(TimeSpan.FromSeconds(this._rules.PauseSeconds)).ConfigureAwait(false);
        await this.GatherAsync().ConfigureAwait(false);
        await this.SpawnTrapsAsync().ConfigureAwait(false);
        for (var i = 0; i < count && this.Inside.Any(); i++)
        {
            if (!await this.SpawnAsync(i, definition, isBoss).ConfigureAwait(false))
            {
                Interlocked.Decrement(ref this._remaining);
            }
        }

        var cleared = await this.WaitForAsync(() => Volatile.Read(ref this._remaining) <= 0).ConfigureAwait(false) && !this._lost;
        if (cleared)
        {
            this.CurrentPhase = Phase.Cleared;
            this._deadline = DateTime.UtcNow.AddSeconds(this._rules.WaitSeconds);
            foreach (var member in this.Inside.ToList())
            {
                await this.RewardAsync(member).ConfigureAwait(false);
            }

            await this.BroadcastAsync().ConfigureAwait(false);
            return true;
        }

        this.CurrentPhase = Phase.Lost;
        await this.BroadcastAsync().ConfigureAwait(false);
        if (this._lost)
        {
            // The respawn takes the player out of the tower.
            this._deadline = DateTime.UtcNow.AddSeconds(10);
            while (this.Inside.Any() && DateTime.UtcNow < this._deadline)
            {
                await Task.Delay(Tick).ConfigureAwait(false);
            }
        }

        return false;
    }

    /// <summary>Gives a member the prize of its first clear of the floor, in its own tower.</summary>
    private async ValueTask RewardAsync(Member member)
    {
        if (member.Character.CharacterClass is not { } characterClass)
        {
            return;
        }

        var roll = TowerReward.Roll(this._rules, this.Floor, this.GameContext.Configuration, characterClass, Random.Shared);
        member.Reward = await TowerProgress.ClearAsync(member.Player, member.Character, this.Floor, roll, this.IsParty).ConfigureAwait(false);
        this.Logger.LogInformation(
            "{character} cleared the {tower} tower floor {floor}: {wcoin} WCoin, items {items}.",
            member.Character.Name,
            this.IsParty ? "party" : "solo",
            this.Floor,
            member.Reward?.WCoin,
            string.Join(", ", member.Reward?.Items ?? []));
    }

    private async ValueTask<bool> SpawnAsync(int index, MonsterDefinition definition, bool isBoss)
    {
        // The monsters appear away from the arriving players, on a free tile of the room.
        var room = this.Room;
        if ((isBoss ? this.FindTile(room, BossDistance) ?? this.FindTile(room, SpawnDistance) : this.FindTile(room, SpawnDistance)) is not { } tile)
        {
            return false;
        }

        var area = new Model.MonsterSpawnArea
        {
            Id = Guid.NewGuid(),
            MonsterDefinition = definition,
            GameMap = this.Map.Definition,
            Quantity = 1,
            SpawnTrigger = SpawnTrigger.OnceAtEventStart,
            X1 = tile.X,
            X2 = tile.X,
            Y1 = tile.Y,
            Y2 = tile.Y,
        };
        return await this._spawner.InitializeSpawnAsync(index, this.Map, area, null, NullDropGenerator.Instance).ConfigureAwait(false) is not null;
    }

    private async ValueTask SpawnTrapsAsync()
    {
        var index = 1000;
        foreach (var trap in this.Room.Traps)
        {
            var area = new Model.MonsterSpawnArea
            {
                Id = Guid.NewGuid(),
                MonsterDefinition = TowerMonsters.GetTrap(this.GameContext.Configuration, this._rules, this.Floor, trap.Number),
                GameMap = this.Map.Definition,
                Quantity = 1,
                SpawnTrigger = SpawnTrigger.OnceAtEventStart,
                X1 = trap.X,
                X2 = trap.X,
                Y1 = trap.Y,
                Y2 = trap.Y,
                Direction = trap.Number == 102 ? Direction.SouthEast : Direction.SouthWest,
            };
            if (await this._spawner.InitializeSpawnAsync(index++, this.Map, area, null, NullDropGenerator.Instance).ConfigureAwait(false) is { } npc)
            {
                this._traps.Add(npc);
            }
        }
    }

    private async ValueTask RemoveTrapsAsync()
    {
        foreach (var trap in this._traps)
        {
            await this.Map.RemoveAsync(trap).ConfigureAwait(false);
            trap.Dispose();
        }

        this._traps.Clear();
    }

    /// <summary>A random free tile of the room, at least the distance away from its arrival and off its traps.</summary>
    private Point? FindTile(TowerRoom room, double distance)
    {
        for (var attempt = 0; attempt < 100; attempt++)
        {
            var point = new Point((byte)Random.Shared.Next(room.Area.StartX, room.Area.EndX + 1), (byte)Random.Shared.Next(room.Area.StartY, room.Area.EndY + 1));
            if (this.Map.Terrain.WalkMap[point.X, point.Y] && point.EuclideanDistanceTo(room.Arrival) >= distance
                && !room.Traps.Any(trap => Math.Abs(trap.X - point.X) <= 1 && Math.Abs(trap.Y - point.Y) <= 1))
            {
                return point;
            }
        }

        return null;
    }

    /// <summary>Waits until the condition is met.</summary>
    /// <returns>False, when the time ran out, or everybody left, or the floor was lost before.</returns>
    private async ValueTask<bool> WaitForAsync(Func<bool> condition)
    {
        while (this.Inside.Any() && !this._lost && DateTime.UtcNow < this._deadline)
        {
            if (condition())
            {
                return true;
            }

            // The party loses when nobody is left to fight in the room and nobody is about to come back from a death.
            if (this.IsParty && this.CurrentPhase == Phase.Fight && !this.Fighters.Any() && this.Inside.All(member => member.Player.IsAlive))
            {
                return false;
            }

            await Task.Delay(Tick).ConfigureAwait(false);
        }

        return false;
    }

    private async ValueTask BroadcastAsync()
    {
        foreach (var member in this.Inside.ToList())
        {
            await TowerPlugIn.SendAsync(member.Player, this.GetStatus(member.Player)).ConfigureAwait(false);
        }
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

    private async ValueTask SendTerrainToAllAsync()
    {
        foreach (var member in this.Inside.ToList())
        {
            await this.SendTerrainAsync(member.Player).ConfigureAwait(false);
        }
    }

    /// <summary>Tells a client which gates and whether the corridor are closed, as the server has them.</summary>
    private async ValueTask SendTerrainAsync(Player player)
    {
        var closed = TowerRooms.All.Where(room => room != this._openGate).Select(room => room.Gate).ToList();
        var open = TowerRooms.All.Where(room => room == this._openGate).Select(room => room.Gate).ToList();
        (this._corridorClosed ? closed : open).Add(Corridor);
        await player.InvokeViewPlugInAsync<IChangeTerrainAttributesViewPlugin>(p => p.ChangeAttributesAsync(TerrainAttributeType.Blocked, true, closed)).ConfigureAwait(false);
        if (open.Count > 0)
        {
            await player.InvokeViewPlugInAsync<IChangeTerrainAttributesViewPlugin>(p => p.ChangeAttributesAsync(TerrainAttributeType.Blocked, false, open)).ConfigureAwait(false);
        }
    }

    /// <summary>A player of the visit and its prize of the current floor.</summary>
    private sealed class Member(Player player, Character character)
    {
        public Player Player { get; } = player;

        public Character Character { get; } = character;

        public TowerReward? Reward { get; set; }
    }
}
