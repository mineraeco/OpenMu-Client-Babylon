// <copyright file="BossRewardStrategy.cs" company="MUnique">
// Licensed under the MIT License. See LICENSE file in the project root for full license information.
// </copyright>

namespace MUnique.OpenMU.GameLogic.BossRewards;

using MUnique.OpenMU.DataModel;
using MUnique.OpenMU.DataModel.Configuration;
using MUnique.OpenMU.DataModel.Configuration.Items;
using MUnique.OpenMU.DataModel.Entities;
using MUnique.OpenMU.GameLogic.Attributes;
using MUnique.OpenMU.GameLogic.PlugIns;
using MUnique.OpenMU.PlugIns;

/// <summary>Rolls one reward from the active Season 6 equipment and its eligible native options.</summary>
public abstract class BossRewardStrategy : IMonsterRewardStrategy, ISupportCustomConfiguration<BossRewardSettings>, ISupportDefaultCustomConfiguration
{
    public abstract short Key { get; }

    public virtual ushort? MapNumber => null;

    public virtual bool KeepsNormalDrops => false;

    protected virtual bool AlwaysLuck => false;

    protected virtual bool IncludeSetWeapons => false;

    public BossRewardSettings? Configuration { get; set; }

    public abstract object CreateDefaultConfig();

    public virtual Item? CreateReward(GameConfiguration configuration)
    {
        var settings = this.Configuration ?? (BossRewardSettings)this.CreateDefaultConfig();
        var excellent = Random.Shared.Next(100) < settings.ExcellentPercent;
        var count = Math.Max(1, settings.ExcellentOptions);
        var canRollSecond = count == 1 && settings.SecondExcellentOptionPercent > 0;
        var pool = configuration.Items.Where(def => def.IsActive
            && Options(def, ItemOptionTypes.Luck).Any()
            && (excellent
                ? this.IsExcellentCandidate(def, settings) && Options(def, ItemOptionTypes.Excellent).Count() >= (canRollSecond ? 2 : count)
                : def.MaximumSockets == 0 && this.EligiblePieces(def, settings).Any()
                  && (settings.AdditionalOptionLevel == 0 || AdditionalOptions(def, settings.AdditionalOptionLevel).Any()))).ToArray();
        if (pool.Length == 0)
        {
            return null;
        }

        var item = new TemporaryItem { Definition = pool[Random.Shared.Next(pool.Length)] };
        if (excellent)
        {
            if (canRollSecond && Random.Shared.Next(100) < settings.SecondExcellentOptionPercent)
            {
                count = 2;
            }

            var options = Options(item.Definition, ItemOptionTypes.Excellent).ToArray();
            Random.Shared.Shuffle(options);
            foreach (var option in options.Take(count))
            {
                item.ItemOptions.Add(new ItemOptionLink { ItemOption = option });
            }
        }
        else
        {
            if (settings.AdditionalOptionLevel > 0)
            {
                var options = AdditionalOptions(item.Definition, settings.AdditionalOptionLevel).ToArray();
                item.ItemOptions.Add(new ItemOptionLink { ItemOption = options[Random.Shared.Next(options.Length)], Level = settings.AdditionalOptionLevel });
            }

            var pieces = this.EligiblePieces(item.Definition, settings).ToArray();
            var piece = pieces[Random.Shared.Next(pieces.Length)];
            item.ItemSetGroups.Add(piece);
            if (piece.BonusOption is { } bonus)
            {
                var levels = bonus.LevelDependentOptions.ToArray();
                item.ItemOptions.Add(new ItemOptionLink { ItemOption = bonus, Level = levels[Random.Shared.Next(levels.Length)].Level });
            }
        }

        if (this.AlwaysLuck || Random.Shared.Next(100) < settings.LuckPercent)
        {
            item.ItemOptions.Add(new ItemOptionLink { ItemOption = Options(item.Definition, ItemOptionTypes.Luck).First() });
        }

        item.HasSkill = item.CanHaveSkill();
        item.Durability = item.GetMaximumDurabilityOfOnePiece();
        return item;
    }

    protected virtual bool IsExcellentCandidate(ItemDefinition definition, BossRewardSettings settings)
        => definition.MaximumSockets == 0 && (settings.ExcellentArmorNumbers.Length > 0
            ? definition.Group is >= 7 and <= 11 && settings.ExcellentArmorNumbers.Contains(definition.Number)
            : definition.Group < 12 && definition.Requirements.Any(req => req.Attribute == Stats.Level && req.MinimumValue == settings.RequiredLevel));

    private static IEnumerable<IncreasableItemOption> Options(ItemDefinition definition, ItemOptionType type)
        => definition.PossibleItemOptions.SelectMany(group => group.PossibleOptions).Where(option => option.OptionType == type).Distinct();

    private static IEnumerable<IncreasableItemOption> AdditionalOptions(ItemDefinition definition, byte level)
        => Options(definition, ItemOptionTypes.Option).Where(option => option.LevelDependentOptions.Any(entry => entry.Level == level));

    private IEnumerable<ItemOfItemSet> EligiblePieces(ItemDefinition definition, BossRewardSettings settings)
    {
        bool IsTierArmor(ItemDefinition? item) => item is { Group: >= 7 and <= 11 } && settings.AncientArmorNumbers.Contains(item.Number);
        if (settings.AncientArmorNumbers.Length == 0 || IsTierArmor(definition))
        {
            return Pieces(definition);
        }

        return this.IncludeSetWeapons && definition.Group <= 5
            ? Pieces(definition).Where(piece => piece.ItemSetGroup?.Items.Any(member => IsTierArmor(member.ItemDefinition)) == true)
            : [];
    }

    private static IEnumerable<ItemOfItemSet> Pieces(ItemDefinition definition)
        => definition.PossibleItemSetGroups.Where(group => group.Options?.PossibleOptions.Any(option => option.OptionType == ItemOptionTypes.AncientOption) == true)
            .SelectMany(group => group.Items).Where(piece => piece.ItemDefinition == definition && piece.AncientSetDiscriminator > 0
                && piece.BonusOption?.LevelDependentOptions.Count > 0);
}
