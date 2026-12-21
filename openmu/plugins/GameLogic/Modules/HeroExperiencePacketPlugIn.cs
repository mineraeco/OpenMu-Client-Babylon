// <copyright file="HeroExperiencePacketPlugIn.cs" company="MUnique">
// Licensed under the MIT License. See LICENSE file in the project root for full license information.
// </copyright>

namespace MUnique.OpenMU.GameLogic.Modules;

using System.Buffers.Binary;
using System.Runtime.InteropServices;
using System.Text.Json;
using MUnique.OpenMU.AttributeSystem;
using MUnique.OpenMU.DataModel.Configuration;
using MUnique.OpenMU.DataModel.Entities;
using MUnique.OpenMU.Interfaces;
using MUnique.OpenMU.GameLogic.Attributes;
using MUnique.OpenMU.GameLogic.Views.Modules;
using MUnique.OpenMU.PlugIns;

/// <summary>Reports the current server and character multipliers used for kill experience.</summary>
[PlugIn]
[Display(Name = "Browser experience rate", Description = "Shows the character's active experience rate in the HUD.")]
[Guid("b872364a-2430-47d7-b99f-c79b8ccfd85c")]
public sealed class HeroExperiencePacketPlugIn : IModulePacketPlugIn
{
    /// <inheritdoc />
    public string Key => "hero";

    /// <inheritdoc />
    public async ValueTask HandlePacketAsync(Player player, ReadOnlyMemory<byte> payload)
    {
        if (player.SelectedCharacter?.CharacterClass is not { } characterClass || player.Attributes is not { } attributes)
        {
            return;
        }

#if VIP_TIERS
        if (payload.Length > 7 && payload.Span[0] == (byte)'{')
        {
            await Hunting.HuntingPanel.HandleAsync(player, payload).ConfigureAwait(false);
            return;
        }
#endif
        if (payload.Length is 8 or 10 && payload.Span[4] == 5)
        {
            // Several stat points at once, as `/add str 100` adds them: [id][5][stat 0-4][amount u16, or u32 up to 99999].
            // The protocol's own request adds one point; the original client repeats it point by point.
            var amount = payload.Length == 8
                ? BinaryPrimitives.ReadUInt16LittleEndian(payload.Span[6..])
                : Math.Min(BinaryPrimitives.ReadUInt32LittleEndian(payload.Span[6..]), MaximumStatPointsPerRequest);
            var added = await AddStatPointsAsync(player, payload.Span[5], (int)amount).ConfigureAwait(false);
            var answer = JsonSerializer.SerializeToUtf8Bytes(new { id = BinaryPrimitives.ReadUInt32LittleEndian(payload.Span), added, points = Math.Max(0, player.SelectedCharacter.LevelUpPoints) });
            await player.InvokeViewPlugInAsync<IModulePacketViewPlugIn>(view => view.SendModulePacketAsync(this.Key, answer)).ConfigureAwait(false);
            return;
        }

        if (payload.Length == 7 && payload.Span[4] is 2 or 3)
        {
            var number = BinaryPrimitives.ReadUInt16LittleEndian(payload.Span[5..]);
            var values = new List<(AttributeDefinition Target, float Value, bool Percent, float? Maximum)>();
            if (payload.Span[4] == 2 && player.SkillList?.GetSkill(number) is { Skill.SkillType: SkillType.Buff, Skill.MagicEffectDef.Duration: not null } entry)
            {
                if (entry.PowerUps is null)
                {
                    player.CreateMagicEffectPowerUp(entry);
                }

                foreach (var (target, element) in entry.PowerUpsPvp ?? [])
                {
                    AddValue(target, element);
                }
            }
            else if (payload.Span[4] == 3 && player.MagicEffectList.TryGetEffect((short)number, out var effect))
            {
                foreach (var power in effect.PowerUpElements)
                {
                    AddValue(power.Target, power.Element);
                }
            }

            object? damage = null;
            float? heal = null;
            float? shield = null;
            if (payload.Span[4] == 2 && player.SkillList?.GetSkill(number) is { Skill: { } skill } skillEntry)
            {
                if (skill.SkillType == SkillType.Regeneration)
                {
                    // Heal restores health, the Muse Elf's Recovery the shield.
                    heal = RegenerationAmount(player, skillEntry, Stats.CurrentHealth);
                    shield = RegenerationAmount(player, skillEntry, Stats.CurrentShield);
                }
                else if (skill.SkillType is not (SkillType.Buff or SkillType.SummonMonster or SkillType.PassiveBoost) && TryGetBaseDamage(player, skillEntry, out var minimum, out var maximum))
                {
                    damage = new { min = minimum, max = maximum };
                }
            }

            var shown = values.Select(v => new
            {
                name = new LocalizedString(v.Target.Designation!).GetTranslation(player.Culture),
                value = Math.Min(v.Value, v.Maximum ?? float.MaxValue) * (v.Percent ? 100 : 1),
                percent = v.Percent,
            });
            var response = JsonSerializer.SerializeToUtf8Bytes(new { id = BinaryPrimitives.ReadUInt32LittleEndian(payload.Span), values = shown, damage, heal, shield });
            await player.InvokeViewPlugInAsync<IModulePacketViewPlugIn>(view => view.SendModulePacketAsync(this.Key, response)).ConfigureAwait(false);
            return;

            void AddValue(AttributeDefinition target, IElement element)
            {
                if (!float.IsFinite(element.Value) || element.Value == 0 || target.Designation is null)
                {
                    return;
                }

                var value = element.Value;
                var percent = element.AggregateType == AggregateType.Multiplicate
                    || target == Stats.SoulBarrierReceiveDecrement || target == Stats.DamageReflection
                    || target == Stats.DefenseIgnoreChance || target == Stats.CriticalDamageChance
                    || target == Stats.ExcellentDamageChance || target == Stats.DoubleDamageChance
                    || target == Stats.SwellLifeHealthIncrease || target == Stats.SwellLifeManaIncrease;
                if (element.AggregateType == AggregateType.Multiplicate)
                {
                    values.Add((target, value - 1, percent, null));
                    return;
                }

                // An attribute with a maximum never goes past it (Soul Barrier stops at 70%): its raw values are
                // added up and shown capped, the same value as the character window.
                var maximum = player.GameContext.Configuration.Attributes.FirstOrDefault(a => a == target)?.MaximumValue;
                var index = maximum is null ? -1 : values.FindIndex(v => v.Target == target && v.Maximum is not null);
                if (index < 0)
                {
                    values.Add((target, value, percent, maximum));
                }
                else
                {
                    values[index] = values[index] with { Value = values[index].Value + value };
                }
            }
        }

        if (payload.Length == 5 && payload.Span[4] == 4)
        {
            // The effects of the hero and of every party member on this server, with the seconds they have left:
            // the browser client counts them down and drops them at zero, also for members out of sight.
            var party = player.Party?.PartyList.OfType<Player>().Where(member => member != player)
                .Select(member => new { name = member.Name, effects = DescribeEffects(member) }).ToList();
            var effectsReply = JsonSerializer.SerializeToUtf8Bytes(new { id = BinaryPrimitives.ReadUInt32LittleEndian(payload.Span), effects = DescribeEffects(player), party });
            await player.InvokeViewPlugInAsync<IModulePacketViewPlugIn>(view => view.SendModulePacketAsync(this.Key, effectsReply)).ConfigureAwait(false);
            return;
        }

        if (payload.Length == 5 && payload.Span[4] == 1)
        {
            // Character sheet requests share the hero channel with the original four-byte XP query.
            var data = new
            {
                resets = attributes[Stats.Resets],
                wcoin = player.Account?.WCoinC,
                points = Math.Max(0, player.SelectedCharacter.LevelUpPoints),
                str = attributes[Stats.TotalStrength], agi = attributes[Stats.TotalAgility],
                vit = attributes[Stats.TotalVitality], ene = attributes[Stats.TotalEnergy], cmd = attributes[Stats.TotalLeadership],
                hp = attributes[Stats.MaximumHealth], mp = attributes[Stats.MaximumMana],
                sd = attributes[Stats.MaximumShield], ag = attributes[Stats.MaximumAbility],
                min = attributes[Stats.MinimumPhysBaseDmg], max = attributes[Stats.MaximumPhysBaseDmg],
                wizMin = attributes[Stats.MinimumWizBaseDmg], wizMax = attributes[Stats.MaximumWizBaseDmg],
                curseMin = attributes[Stats.MinimumCurseBaseDmg], curseMax = attributes[Stats.MaximumCurseBaseDmg],
                speed = attributes[Stats.AttackSpeed], magicSpeed = attributes[Stats.MagicSpeed],
                // MekkaMU (mekkamu-adjustments.sql): the share of the agility points, limited to 400; items and buffs add the rest.
                speedPoints = SpeedOfPoints(player, AttackSpeedByAgility), magicSpeedPoints = SpeedOfPoints(player, MagicSpeedByAgility),
                maxSpeedPoints = player.GameContext.Configuration.Attributes.FirstOrDefault(a => a.Id == AttackSpeedByAgility)?.MaximumValue,
                maxAttackSpeed = player.GameContext.Configuration.Attributes.FirstOrDefault(a => a == Stats.AttackSpeed)?.MaximumValue,
                maxMagicSpeed = player.GameContext.Configuration.Attributes.FirstOrDefault(a => a == Stats.MagicSpeed)?.MaximumValue,
                attack = attributes[Stats.AttackRatePvm], attackPvp = attributes[Stats.AttackRatePvp],
                defense = attributes[Stats.DefensePvm], defensePvp = attributes[Stats.DefensePvp],
                block = attributes[Stats.DefenseRatePvm], blockPvp = attributes[Stats.DefenseRatePvp],
                critical = attributes[Stats.CriticalDamageChance], excellent = attributes[Stats.ExcellentDamageChance],
                twice = attributes[Stats.DoubleDamageChance], ignore = attributes[Stats.DefenseIgnoreChance],
                gear = ReadEquipmentBonuses(attributes),
                bonuses = new
                {
                    armorReduction = attributes[Stats.ArmorDamageDecrease],
                    // Soul Barrier and the damage factor of wings and options reduce what the armor left, one after the other (AttackableExtensions).
                    soulBarrier = attributes[Stats.SoulBarrierManaTollPerHit] > 0 ? Math.Clamp(attributes[Stats.SoulBarrierReceiveDecrement], 0f, 0.9f) : 0f,
                    receiveDecrease = Math.Clamp(1f - attributes[Stats.DamageReceiveDecrement], 0f, 1f),
                    reflect = attributes[Stats.DamageReflection],
                    zenBonus = attributes[Stats.MoneyAmountRate] - 1f,
                    criticalBonus = attributes[Stats.CriticalDamageBonus],
                    excellentBonus = attributes[Stats.ExcellentDamageBonus],
                },
            };
            var snapshot = JsonSerializer.SerializeToUtf8Bytes(new { id = BinaryPrimitives.ReadUInt32LittleEndian(payload.Span), data });
            await player.InvokeViewPlugInAsync<IModulePacketViewPlugIn>(view => view.SendModulePacketAsync(this.Key, snapshot)).ConfigureAwait(false);
            return;
        }

        if (payload.Length != sizeof(uint))
        {
            return;
        }

        var master = characterClass.IsMasterClass && (short)attributes[Stats.Level] == player.GameContext.Configuration.MaximumLevel;
        var serverRate = master ? player.GameContext.MasterExperienceRate : player.GameContext.ExperienceRate;
        var characterRate = attributes[master ? Stats.MasterExperienceRate : Stats.ExperienceRate] * (1 + attributes[Stats.BonusExperienceRate]);
        var effectiveRate = serverRate * characterRate * (player.CurrentMap?.Definition.ExpMultiplier ?? 1);
#if VIP_TIERS
        effectiveRate *= (float)(Resets.VipResetTier.For(player)?.ExperienceMultiplier ?? 1);
#endif
        // The class line bonus of the party is a share of the server rate added to the rate (see Party):
        // 360 with two class lines and a server rate of 100 becomes 364.
        var partyRate = serverRate * (player.CurrentMap?.Definition.ExpMultiplier ?? 1) * PartyClassBonus(player);
        effectiveRate += (float)partyRate;

        // MekkaMU: the gens war bonus is a share of the server rate added the same way (GensWarPlugIn).
        effectiveRate += (float)(serverRate * (player.CurrentMap?.Definition.ExpMultiplier ?? 1) * Hunting.GensWar.GensWarPlugIn.ExperienceShare(player));
        var reply = new byte[sizeof(uint) + (3 * sizeof(double))];
        payload.CopyTo(reply);
        BinaryPrimitives.WriteDoubleLittleEndian(reply.AsSpan(4), serverRate);
        BinaryPrimitives.WriteDoubleLittleEndian(reply.AsSpan(12), effectiveRate);
        BinaryPrimitives.WriteDoubleLittleEndian(reply.AsSpan(20), partyRate);
        await player.InvokeViewPlugInAsync<IModulePacketViewPlugIn>(view => view.SendModulePacketAsync(this.Key, reply)).ConfigureAwait(false);
    }

    /// <summary>The most points one request adds: the amount box of the character info window takes five digits.</summary>
    private const uint MaximumStatPointsPerRequest = 99999;

    /// <summary>The attack speed of the agility points (mekkamu-adjustments.sql), limited to 400.</summary>
    private static readonly Guid AttackSpeedByAgility = new("a5d0c3e1-7b2f-4c19-9e64-1f0d8a3b5c71");

    /// <summary>The magic speed of the agility points (mekkamu-adjustments.sql), limited to 400.</summary>
    private static readonly Guid MagicSpeedByAgility = new("b6e1d4f2-8c3a-4d2a-8f75-2a1e9b4c6d82");

    private static float? SpeedOfPoints(Player player, Guid attributeId)
        => player.GameContext.Configuration.Attributes.FirstOrDefault(a => a.Id == attributeId) is { } attribute
            ? player.Attributes?[attribute]
            : null;

    private static readonly PlayerActions.Character.IncreaseStatsAction IncreaseStats = new();

    /// <summary>Adds up to <paramref name="amount"/> points to a stat (the client's order: str, agi, vit, ene, cmd) and returns how many were added.</summary>
    private static async ValueTask<int> AddStatPointsAsync(Player player, byte stat, int amount)
    {
        var attribute = stat switch
        {
            0 => Stats.BaseStrength,
            1 => Stats.BaseAgility,
            2 => Stats.BaseVitality,
            3 => Stats.BaseEnergy,
            4 => Stats.BaseLeadership,
            _ => null,
        };
        if (attribute is null || amount == 0 || player.SelectedCharacter is not { } character || player.Attributes is not { } attributes
            || player.PlayerState.CurrentState != PlayerState.EnteredWorld)
        {
            return 0;
        }

        amount = Math.Min(amount, character.LevelUpPoints);
        if (amount <= 0)
        {
            return 0;
        }

        var before = attributes[attribute];
        while (amount > 0)
        {
            // OpenMU's action takes a ushort; more than that goes in parts.
            var part = (ushort)Math.Min(amount, ushort.MaxValue);
            var pointsBefore = character.LevelUpPoints;
            await IncreaseStats.IncreaseStatsAsync(player, attribute, part).ConfigureAwait(false);
            if (character.LevelUpPoints == pointsBefore)
            {
                break;
            }

            amount -= part;
        }

        return (int)(attributes[attribute] - before);
    }

    /// <summary>
    /// The party's class line bonus as the hero would get it for a kill now: <see cref="Stats.PartyClassExperienceBonus"/>
    /// for every class line among the members on the hero's map within <see cref="Stats.PartyExperienceBonusRange"/> steps,
    /// the hero included, when at least two members count (the same rule as OpenMU's PartyExperienceBonus, which is internal).
    /// </summary>
    private static double PartyClassBonus(Player player)
    {
        if (player.Party?.PartyList is not { Count: > 1 } members || members[0] is not Player { Attributes: { } attributes })
        {
            return 0;
        }

        var bonus = attributes[Stats.PartyClassExperienceBonus];
        if (!(bonus > 0) || !float.IsFinite(bonus))
        {
            return 0;
        }

        var range = attributes[Stats.PartyExperienceBonusRange];
        var nearby = members.OfType<Player>()
            .Where(member => member == player || (member.CurrentMap == player.CurrentMap
                && (range <= 0 || member.GetDistanceTo(player) <= range)))
            .ToList();
        if (nearby.Count < 2)
        {
            return 0;
        }

        var lines = nearby.Select(member => LastClassOfLine(member.SelectedCharacter?.CharacterClass))
            .OfType<DataModel.Configuration.CharacterClass>()
            .Distinct(ReferenceEqualityComparer.Instance)
            .Count();
        return bonus * lines;
    }

    private static DataModel.Configuration.CharacterClass? LastClassOfLine(DataModel.Configuration.CharacterClass? characterClass)
    {
        var steps = 0;
        while (characterClass?.NextGenerationClass is { } next && steps++ < 8)
        {
            characterClass = next;
        }

        return characterClass;
    }

    /// <summary>`AttackableExtensions.GetBaseDmg` is private to OpenMU; the tooltip reads it once by reflection, and shows no range if it is renamed.</summary>
    private static readonly System.Reflection.MethodInfo? BaseDamageMethod = typeof(AttackableExtensions).GetMethod(
        "GetBaseDmg", System.Reflection.BindingFlags.NonPublic | System.Reflection.BindingFlags.Static);

    /// <summary>The skill's damage range for the caster as it is now (stats, items, skill level), before the target's defense and the rolls.</summary>
    private static bool TryGetBaseDamage(Player player, SkillEntry skillEntry, out int minimum, out int maximum)
    {
        minimum = maximum = 0;
        if (BaseDamageMethod is null || player.Attributes is null)
        {
            return false;
        }

        var arguments = new object?[] { player, skillEntry, 0, 0, DamageType.Physical };
        try
        {
            BaseDamageMethod.Invoke(null, arguments);
        }
        catch (System.Reflection.TargetInvocationException)
        {
            return false;
        }

        minimum = (int)arguments[2]!;
        maximum = (int)arguments[3]!;
        return maximum > 0;
    }

    /// <summary>What one cast restores of <paramref name="attribute"/>, as `AttackableExtensions.ApplyRegenerationAsync` adds it.</summary>
    private static float? RegenerationAmount(Player player, SkillEntry skillEntry, AttributeDefinition attribute)
    {
        if (player.Attributes is null || skillEntry.Skill?.MagicEffectDef is not { } effect)
        {
            return null;
        }

        var total = 0f;
        foreach (var powerUp in effect.PowerUpDefinitions)
        {
            if (powerUp.TargetAttribute != attribute)
            {
                continue;
            }

            var value = player.Attributes.CreateElement(powerUp).Value;
            total += value + (skillEntry.Level == 0 ? 0 : value * skillEntry.CalculateValue() / 100);
        }

        return total > 0 ? total : null;
    }

    /// <summary>Effects which last longer than this are shown without a time, like the original's item effects without one.</summary>
    private static readonly TimeSpan LongestShownDuration = TimeSpan.FromDays(1);

    private static List<object> DescribeEffects(Player player)
    {
        var result = new List<object>();
        foreach (var effect in player.MagicEffectList.GetActiveEffectsSnapshot())
        {
            if (effect.Definition.Number <= 0 || effect.IsDisposing || effect.IsDisposed)
            {
                continue;
            }

            var left = effect.TimeLeft;
            result.Add(new { id = effect.Definition.Number, left = effect.Duration > LongestShownDuration ? (double?)null : Math.Ceiling(left.TotalSeconds), total = effect.Duration > LongestShownDuration ? (double?)null : Math.Ceiling(effect.Duration.TotalSeconds) });
        }

        return result;
    }

    // Only live equipment and active set wrappers contribute. Attribute relationships also
    // contain level, allocated points and buffs, which aren't equipment bonuses.
    private static Dictionary<string, object> ReadEquipmentBonuses(ItemAwareAttributeSystem attributes)
    {
        var result = new Dictionary<string, object>();
        var applied = attributes.ItemPowerUps.Values.SelectMany(powers => powers).ToHashSet();
        if (attributes.ItemSetPowerUps is { } sets)
        {
            applied.UnionWith(sets);
        }

        foreach (var (key, target, additiveRatio) in GearAttributes)
        {
            var flat = 0f;
            var ratio = 0f;
            var factor = 1f;
            if (attributes.GetComposableAttribute(target) is not { } attribute)
            {
                continue;
            }

            foreach (var element in attribute.Elements.OfType<PowerUpWrapper>().Where(applied.Contains))
            {
                if (element.AggregateType == AggregateType.Multiplicate)
                {
                    factor *= element.Value;
                }
                else if (additiveRatio)
                {
                    ratio += element.Value;
                }
                else
                {
                    flat += element.Value;
                }
            }

            var rate = factor - 1f + ratio;
            if ((flat != 0 || rate != 0) && float.IsFinite(flat) && float.IsFinite(rate))
            {
                result[key] = new { flat, rate };
            }
        }

        return result;
    }

    private static readonly (string Key, AttributeDefinition Target, bool AdditiveRatio)[] GearAttributes =
    [
        ("hp", Stats.MaximumHealth, false), ("mp", Stats.MaximumMana, false),
        ("sd", Stats.MaximumShield, false), ("ag", Stats.MaximumAbility, false),
        ("hpRegen", Stats.HealthRecoveryAbsolute, false), ("mpRegen", Stats.ManaRecoveryAbsolute, false),
        ("agRegen", Stats.AbilityRecoveryAbsolute, false), ("sdRegen", Stats.ShieldRecoveryMultiplier, false),
        ("sdAuto", Stats.ShieldRecoveryEverywhere, false),
        ("hpKill", Stats.HealthAfterMonsterKillMultiplier, true), ("mpKill", Stats.ManaAfterMonsterKillMultiplier, true),
        ("str", Stats.TotalStrength, false), ("agi", Stats.TotalAgility, false),
        ("vit", Stats.TotalVitality, false), ("ene", Stats.TotalEnergy, false), ("cmd", Stats.TotalLeadership, false),
        ("damage", Stats.BaseDamageBonus, false), ("minDamage", Stats.BaseMinDamageBonus, false),
        ("maxDamage", Stats.BaseMaxDamageBonus, false), ("skill", Stats.SkillDamageBonus, false),
        ("pvpDamage", Stats.FinalDamageIncreasePvp, false), ("sdBypass", Stats.ShieldBypassChance, true),
        ("pvpDefense", Stats.DefensePvp, false), ("shield", Stats.ShieldItemDefenseIncrease, true),
        ("sdAbsorb", Stats.ShieldRateIncrease, true), ("sdPierce", Stats.ShieldDecreaseRateIncrease, false),
        ("pvpHit", Stats.AttackRatePvp, false), ("pvpBlock", Stats.DefenseRatePvp, false),
        ("pvmHit", Stats.AttackRatePvm, false), ("pvmBlock", Stats.DefenseRatePvm, false),
        ("physicalMin", Stats.MinimumPhysBaseDmg, false), ("physicalMax", Stats.MaximumPhysBaseDmg, false),
        ("magic", Stats.WizardryBaseDmg, false), ("magicRate", Stats.WizardryBaseDmgIncrease, true),
        ("physical", Stats.PhysicalBaseDmg, false), ("twoHand", Stats.TwoHandedWeaponDamageIncrease, true),
        ("finalDamage", Stats.FinalDamageBonus, false), ("defense", Stats.DefenseFinal, false),
        ("armor", Stats.DefenseBase, false), ("withShield", Stats.DefenseIncreaseWithEquippedShield, true),
        ("agCost", Stats.AbilityUsageReduction, true), ("durability", Stats.WeaponDurationIncrease, true),
    ];

}
