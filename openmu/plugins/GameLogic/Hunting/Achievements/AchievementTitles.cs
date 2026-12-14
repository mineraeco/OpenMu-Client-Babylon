// <copyright file="AchievementTitles.cs" company="MUnique">
// Licensed under the MIT License. See LICENSE file in the project root for full license information.
// </copyright>

namespace MUnique.OpenMU.GameLogic.Hunting.Achievements;

using System.Collections.Concurrent;
using Microsoft.Extensions.Logging;
using MUnique.OpenMU.AttributeSystem;
using MUnique.OpenMU.GameLogic.Attributes;

/// <summary>
/// The titles of each character in the world. Every title the character earned gives its bonus, and the bonuses add up
/// (owner, 14 December 2026); the character picks only which one is shown above its name. The bonus is a set of attribute
/// elements of the player, rebuilt whenever the achievements are read and taken off when the character leaves.
/// </summary>
internal static class AchievementTitles
{
    private static readonly ConcurrentDictionary<Player, Shown> Players = new();

    /// <summary>The shown title of an online character, by its name.</summary>
    private static readonly ConcurrentDictionary<string, Shown> Names = new(StringComparer.OrdinalIgnoreCase);

    /// <summary>The bonus of the earned titles of each player: which titles it is made of, and its elements.</summary>
    private static readonly ConcurrentDictionary<Player, Bonus> Bonuses = new();

    /// <summary>The title of the character, or null.</summary>
    public static Shown? Of(Player player) => Players.GetValueOrDefault(player);

    /// <summary>The title of an online character, or null.</summary>
    public static Shown? Of(string name) => Names.GetValueOrDefault(name);

    /// <summary>Reads the titles of the character which entered the world: puts the bonus on and shows the chosen title.</summary>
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
                Show(player, progress.FirstOrDefault(p => p.Entry.Id == title && p.HasTitle));
            }
        }
        catch (Exception ex)
        {
            player.Logger.LogError(ex, "Could not load the titles of {character}.", character.Name);
        }
    }

    /// <summary>Shows the title of the achievement above the character's name, or no title with null.</summary>
    public static void Show(Player player, AchievementProgress? progress)
    {
        Hide(player);
        if (progress?.Entry.Title is not { } title || player.SelectedCharacter is not { } character)
        {
            return;
        }

        var shown = new Shown(character.Name, progress.Entry.Id, title, progress.Entry.Monster);
        Players[player] = shown;
        Names[character.Name] = shown;
    }

    /// <summary>Puts on the bonus of every earned title of the progress, when the earned titles changed.</summary>
    public static void UpdateBonus(Player player, IReadOnlyList<AchievementProgress> progress)
    {
        if (player.Attributes is not { } attributes || player.SelectedCharacter is null)
        {
            return;
        }

        var earned = progress.Where(p => p.HasTitle).Select(p => p.Entry).ToList();
        var key = string.Join(',', earned.Select(e => e.Id).Order(StringComparer.Ordinal));
        if (Bonuses.TryGetValue(player, out var current) && current.Key == key)
        {
            return;
        }

        RemoveBonus(player);
        var elements = new List<(IElement Element, AttributeDefinition Attribute)>();
        void Add(float value, AggregateType aggregate, params AttributeDefinition[] targets)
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

        var titles = earned.Select(e => e.Title!).ToList();
        Add(titles.Sum(t => t.ExperiencePercent) / 100f, AggregateType.AddRaw, Stats.BonusExperienceRate);
        Add(titles.Sum(t => t.ZenPercent) / 100f, AggregateType.AddRaw, Stats.MoneyAmountRate);
        Add(titles.Sum(t => t.Attack), AggregateType.AddRaw, Stats.BaseDamageBonus, Stats.CurseBaseDmg);
        Add(titles.Sum(t => t.Defense), AggregateType.AddFinal, Stats.DefenseFinal);
        Add(titles.Sum(t => t.Health), AggregateType.AddFinal, Stats.MaximumHealth);
        Add(titles.Sum(t => t.Mana), AggregateType.AddFinal, Stats.MaximumMana);
        Bonuses[player] = new Bonus(key, elements);
    }

    /// <summary>Takes the titles and their bonus off the player which leaves the world.</summary>
    public static void Forget(Player player)
    {
        Hide(player);
        RemoveBonus(player);
    }

    private static void Hide(Player player)
    {
        if (Players.TryRemove(player, out var shown))
        {
            Names.TryRemove(new KeyValuePair<string, Shown>(shown.Name, shown));
        }
    }

    private static void RemoveBonus(Player player)
    {
        if (!Bonuses.TryRemove(player, out var bonus))
        {
            return;
        }

        foreach (var (element, attribute) in bonus.Elements)
        {
            player.Attributes?.RemoveElement(element, attribute);
        }
    }

    /// <summary>A title shown on a character.</summary>
    /// <param name="Name">The name of the character.</param>
    /// <param name="Achievement">The achievement which gave it.</param>
    /// <param name="Title">The title and its bonus.</param>
    /// <param name="Monster">The Spots monster of a monster title, or -1.</param>
    internal sealed record Shown(string Name, string Achievement, AchievementTitle Title, short Monster);

    /// <summary>The bonus of the earned titles of a player.</summary>
    /// <param name="Key">The ids of the earned titles.</param>
    /// <param name="Elements">The attribute elements of the bonus.</param>
    private sealed record Bonus(string Key, IReadOnlyList<(IElement Element, AttributeDefinition Attribute)> Elements);
}
