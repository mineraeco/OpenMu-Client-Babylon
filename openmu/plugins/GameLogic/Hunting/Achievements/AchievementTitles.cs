// <copyright file="AchievementTitles.cs" company="MUnique">
// Licensed under the MIT License. See LICENSE file in the project root for full license information.
// </copyright>

namespace MUnique.OpenMU.GameLogic.Hunting.Achievements;

using System.Collections.Concurrent;
using Microsoft.Extensions.Logging;
using MUnique.OpenMU.AttributeSystem;
using MUnique.OpenMU.GameLogic.Attributes;

/// <summary>
/// The title each character in the world shows, and its bonus. The bonus is a set of attribute elements of the player,
/// added when the character enters the world or puts the title on, and taken off with the title.
/// </summary>
internal static class AchievementTitles
{
    private static readonly ConcurrentDictionary<Player, Shown> Players = new();

    /// <summary>The shown title of an online character, by its name.</summary>
    private static readonly ConcurrentDictionary<string, Shown> Names = new(StringComparer.OrdinalIgnoreCase);

    /// <summary>The title of the character, or null.</summary>
    public static Shown? Of(Player player) => Players.GetValueOrDefault(player);

    /// <summary>The title of an online character, or null.</summary>
    public static Shown? Of(string name) => Names.GetValueOrDefault(name);

    /// <summary>Reads the title of the character which entered the world and puts it on, when it still earns it.</summary>
    public static async ValueTask LoadAsync(Player player)
    {
        if (player.SelectedCharacter is not { } character)
        {
            return;
        }

        try
        {
            // The title is read through mu_plugins.achievement_state: the game's role may only call the functions.
            var (title, progress) = await AchievementBoard.TitleAsync(player).ConfigureAwait(false);
            if (title is not null)
            {
                Apply(player, progress.FirstOrDefault(p => p.Entry.Id == title && p.HasTitle));
            }
        }
        catch (Exception ex)
        {
            player.Logger.LogError(ex, "Could not load the title of {character}.", character.Name);
        }
    }

    /// <summary>Puts the title of the achievement on the character, or takes the title off with null.</summary>
    public static void Apply(Player player, AchievementProgress? progress)
    {
        Forget(player);
        if (progress?.Entry.Title is not { } title || player.Attributes is not { } attributes || player.SelectedCharacter is not { } character)
        {
            return;
        }

        var elements = new List<(IElement Element, AttributeDefinition Attribute)>();
        void Bonus(float value, AggregateType aggregate, params AttributeDefinition[] targets)
        {
            if (value == 0)
            {
                return;
            }

            foreach (var target in targets)
            {
                var element = new ConstantElement(value, aggregate);
                attributes.AddElement(element, target);
                elements.Add((element, target));
            }
        }

        Bonus(title.ExperiencePercent / 100f, AggregateType.AddRaw, Stats.BonusExperienceRate);
        Bonus(title.ZenPercent / 100f, AggregateType.AddRaw, Stats.MoneyAmountRate);
        Bonus(title.Attack, AggregateType.AddRaw, Stats.BaseDamageBonus, Stats.CurseBaseDmg);
        Bonus(title.Defense, AggregateType.AddFinal, Stats.DefenseFinal);
        Bonus(title.Health, AggregateType.AddFinal, Stats.MaximumHealth);
        Bonus(title.Mana, AggregateType.AddFinal, Stats.MaximumMana);
        var shown = new Shown(character.Name, progress.Entry.Id, title, progress.Entry.Monster, elements);
        Players[player] = shown;
        Names[character.Name] = shown;
    }

    /// <summary>Takes the title and its bonus off the player.</summary>
    public static void Forget(Player player)
    {
        if (!Players.TryRemove(player, out var shown))
        {
            return;
        }

        Names.TryRemove(new KeyValuePair<string, Shown>(shown.Name, shown));
        foreach (var (element, attribute) in shown.Elements)
        {
            player.Attributes?.RemoveElement(element, attribute);
        }
    }

    /// <summary>A title on a character.</summary>
    /// <param name="Name">The name of the character.</param>
    /// <param name="Achievement">The achievement which gave it.</param>
    /// <param name="Title">The title and its bonus.</param>
    /// <param name="Monster">The Spots monster of a monster title, or -1.</param>
    /// <param name="Elements">The attribute elements of the bonus.</param>
    internal sealed record Shown(string Name, string Achievement, AchievementTitle Title, short Monster, IReadOnlyList<(IElement Element, AttributeDefinition Attribute)> Elements);
}
