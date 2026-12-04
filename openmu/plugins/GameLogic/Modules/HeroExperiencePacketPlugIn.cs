// <copyright file="HeroExperiencePacketPlugIn.cs" company="MUnique">
// Licensed under the MIT License. See LICENSE file in the project root for full license information.
// </copyright>

namespace MUnique.OpenMU.GameLogic.Modules;

using System.Buffers.Binary;
using System.Runtime.InteropServices;
using System.Text.Json;
using MUnique.OpenMU.AttributeSystem;
using MUnique.OpenMU.DataModel.Configuration;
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
        if (payload.Length == 7 && payload.Span[4] is 2 or 3)
        {
            var number = BinaryPrimitives.ReadUInt16LittleEndian(payload.Span[5..]);
            var values = new List<object>();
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

            var response = JsonSerializer.SerializeToUtf8Bytes(new { id = BinaryPrimitives.ReadUInt32LittleEndian(payload.Span), values });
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
                    || target == Stats.ExcellentDamageChance || target == Stats.DoubleDamageChance;
                if (element.AggregateType == AggregateType.Multiplicate)
                {
                    value -= 1;
                }

                values.Add(new { name = new LocalizedString(target.Designation).GetTranslation(player.Culture), value = percent ? value * 100 : value, percent });
            }
        }

        if (payload.Length == 5 && payload.Span[4] == 1)
        {
            // Character sheet requests share the hero channel with the original four-byte XP query.
            var data = new
            {
                resets = attributes[Stats.Resets],
                wcoin = player.Account?.WCoinC,
                str = attributes[Stats.TotalStrength], agi = attributes[Stats.TotalAgility],
                vit = attributes[Stats.TotalVitality], ene = attributes[Stats.TotalEnergy], cmd = attributes[Stats.TotalLeadership],
                hp = attributes[Stats.MaximumHealth], mp = attributes[Stats.MaximumMana],
                sd = attributes[Stats.MaximumShield], ag = attributes[Stats.MaximumAbility],
                min = attributes[Stats.MinimumPhysBaseDmg], max = attributes[Stats.MaximumPhysBaseDmg],
                wizMin = attributes[Stats.MinimumWizBaseDmg], wizMax = attributes[Stats.MaximumWizBaseDmg],
                curseMin = attributes[Stats.MinimumCurseBaseDmg], curseMax = attributes[Stats.MaximumCurseBaseDmg],
                speed = attributes[Stats.AttackSpeed], magicSpeed = attributes[Stats.MagicSpeed],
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
        var reply = new byte[sizeof(uint) + (2 * sizeof(double))];
        payload.CopyTo(reply);
        BinaryPrimitives.WriteDoubleLittleEndian(reply.AsSpan(4), serverRate);
        BinaryPrimitives.WriteDoubleLittleEndian(reply.AsSpan(12), effectiveRate);
        await player.InvokeViewPlugInAsync<IModulePacketViewPlugIn>(view => view.SendModulePacketAsync(this.Key, reply)).ConfigureAwait(false);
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
