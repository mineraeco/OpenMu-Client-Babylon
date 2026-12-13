// <copyright file="SantaVillagePlugIn.cs" company="MUnique">
// Licensed under the MIT License. See LICENSE file in the project root for full license information.
// </copyright>

namespace MUnique.OpenMU.GameLogic.Hunting;

using System.Runtime.InteropServices;
using MUnique.OpenMU.AttributeSystem;
using MUnique.OpenMU.DataModel.Attributes;
using MUnique.OpenMU.DataModel.Configuration;
using MUnique.OpenMU.GameLogic.Attributes;
using MUnique.OpenMU.GameLogic.CashShop;
using MUnique.OpenMU.GameLogic.NPC;
using MUnique.OpenMU.GameLogic.PlugIns;
using MUnique.OpenMU.Persistence;
using MUnique.OpenMU.PlugIns;
using Npgsql;

/// <summary>
/// The NPCs of Santa Village: each Little Santa gives a free buff for 30 minutes (or fills life or mana),
/// and Santa Claus gives each account a daily gift of WCoin.
/// </summary>
[PlugIn]
[Guid("3a8e5c27-6d14-4f9b-b2c0-71e4d9a6f538")]
[Display(Name = "MekkaMU Santa Village", Description = "Little Santa buffs and Santa Claus' daily WCoin gift.")]
public sealed class SantaVillagePlugIn : IPlayerTalkToNpcPlugIn
{
    private const short SantaClaus = 465;
    private const int GiftWCoin = 30;
    private static readonly TimeSpan BuffDuration = TimeSpan.FromMinutes(30);

    /// <summary>The Little Santas (468-475). The effect numbers are the client's Santa buffs, so they show their own icon and name.</summary>
    private static readonly Dictionary<short, Gift> Gifts = new()
    {
        [468] = new Buff(96, Stats.AttackSpeedAny, 15, AggregateType.AddRaw), // Quickness of Santa
        [469] = new Buff(92, Stats.MaximumHealth, 500, AggregateType.AddRaw), // Cure of Santa
        [470] = new Buff(94, Stats.PhysicalBaseDmg, 30, AggregateType.AddFinal), // Strength of Santa
        [471] = new Buff(93, Stats.MaximumMana, 500, AggregateType.AddRaw), // Safeguard of Santa
        [472] = new Buff(95, Stats.DefenseFinal, 100, AggregateType.AddFinal), // Defense of Santa
        [473] = new Buff(97, Stats.AbilityRecoveryAbsolute, 10, AggregateType.AddRaw), // Luck of Santa
        [474] = new Refill(Stats.CurrentHealth, Stats.MaximumHealth),
        [475] = new Refill(Stats.CurrentMana, Stats.MaximumMana),
    };

    public async ValueTask PlayerTalksToNpcAsync(Player player, NonPlayerCharacter npc, NpcTalkEventArgs eventArgs)
    {
        var number = npc.Definition.Number;
        if (number == SantaClaus)
        {
            eventArgs.HasBeenHandled = true;
            await GiveDailyGiftAsync(player).ConfigureAwait(false);
            return;
        }

        if (!Gifts.TryGetValue(number, out var gift) || player.Attributes is not { } attributes)
        {
            return;
        }

        eventArgs.HasBeenHandled = true;
        switch (gift)
        {
            case Buff buff:
                // The Strength of Santa also adds the same to wizardry and curse damage.
                var elements = buff.Target == Stats.PhysicalBaseDmg
                    ? new[] { Element(buff, Stats.PhysicalBaseDmg), Element(buff, Stats.WizardryBaseDmg), Element(buff, Stats.CurseBaseDmg) }
                    : new[] { Element(buff, buff.Target) };
                await player.MagicEffectList.AddEffectAsync(new MagicEffect(BuffDuration, buff.Definition, elements)).ConfigureAwait(false);
                break;
            case Refill refill:
                attributes[refill.Current] = attributes[refill.Maximum];
                break;
        }
    }

    private static MagicEffect.ElementWithTarget Element(Buff buff, AttributeDefinition target)
        => new(new ConstantElement(buff.Value, buff.Aggregate), target);

    private static async ValueTask GiveDailyGiftAsync(Player player)
    {
        if (player.Account is not { } account)
        {
            return;
        }

        int given;
        await using (var db = new NpgsqlConnection(PlaytimeRewardsPlugIn.ConnectionString.Value))
        {
            await db.OpenAsync().ConfigureAwait(false);
            await using var cmd = new NpgsqlCommand("SELECT mu_plugins.santa_gift(@account,@wcoin)", db);
            cmd.Parameters.AddWithValue("account", account.GetId());
            cmd.Parameters.AddWithValue("wcoin", GiftWCoin);
            given = (int)(await cmd.ExecuteScalarAsync().ConfigureAwait(false) ?? 0);
        }

        if (given <= 0)
        {
            await player.ShowLocalizedBlueMessageAsync(nameof(Properties.PlayerMessage.SantaGiftTaken)).ConfigureAwait(false);
            return;
        }

        await player.ApplyPendingCashShopCoinGrantsAsync().ConfigureAwait(false);
        await player.ShowLocalizedBlueMessageAsync(nameof(Properties.PlayerMessage.SantaGiftFormat), given).ConfigureAwait(false);
    }

    private abstract record Gift;

    private sealed record Buff(short Number, AttributeDefinition Target, float Value, AggregateType Aggregate) : Gift
    {
        // Kept in memory only: the buff ends with the session, like the original's.
        public MagicEffectDefinition Definition { get; } = new SantaEffect
        {
            Number = Number,
            Name = $"Santa {Number}",
            SubType = (byte)(200 + Number - 92),
            InformObservers = true,
            SendDuration = true,
            StopByDeath = false,
        };
    }

    /// <summary>A definition with no stored power-ups: the client gets the plain effect number and draws its own Santa buff.</summary>
    private sealed class SantaEffect : MagicEffectDefinition
    {
        public SantaEffect()
        {
            this.PowerUpDefinitions = new List<PowerUpDefinition>();
            this.PowerUpDefinitionsPvp = new List<PowerUpDefinition>();
        }
    }

    private sealed record Refill(AttributeDefinition Current, AttributeDefinition Maximum) : Gift;
}
