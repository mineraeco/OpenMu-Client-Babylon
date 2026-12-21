// <copyright file="VaultTabs.cs" company="MUnique">
// Licensed under the MIT License. See LICENSE file in the project root for full license information.
// </copyright>

namespace MUnique.OpenMU.GameLogic.Hunting.Vault;

using System.Collections;
using System.Runtime.CompilerServices;
using Microsoft.Extensions.Logging;
using MUnique.OpenMU.DataModel;
using MUnique.OpenMU.DataModel.Entities;
using MUnique.OpenMU.DataModel.Configuration;
using MUnique.OpenMU.DataModel.Configuration.Items;
using MUnique.OpenMU.GameLogic.Views.Vault;
using MUnique.OpenMU.Persistence;
using Npgsql;

/// <summary>
/// MekkaMU: the vault in tabs (owner, 21 December 2026). The main vault is the first tab; every Vault Expansion
/// Certificate of the WCoin shop adds one more, up to <see cref="MaximumTabs"/> for an account, five vaults in all.
/// </summary>
/// <remarks>
/// A tab is an <see cref="ItemStorage"/> of its own, which no account owns: `mu_plugins.vault_tab` (mekkamu-vault-tabs.sql)
/// names it for the account and its place. The open vault (<see cref="Player.Vault"/>) is switched to a tab's storage,
/// which joins the player's persistence context, so its items are saved with the account. The zen stays in the main
/// vault (<see cref="VaultTabStorage"/>). The old extension (a main vault of 240 slots) becomes the first extra tab at
/// the next login, with the items of its second half.
/// </remarks>
internal static class VaultTabs
{
    /// <summary>The extra tabs an account may buy, besides the main vault.</summary>
    public const int MaximumTabs = 4;

    // The tab storages a player's context holds, so a storage joins it once.
    private static readonly ConditionalWeakTable<Player, Loaded> Storages = new();

    /// <summary>The account's tabs and the one the open vault shows (0 = the main vault, null when it's closed).</summary>
    public static async ValueTask<object> StateAsync(Player player)
    {
        if (player.Account is not { } account)
        {
            return new { owned = 0, maximum = MaximumTabs, current = (int?)null };
        }

        var tabs = await TabsAsync(account.GetId()).ConfigureAwait(false);
        return new { owned = tabs.Count, maximum = MaximumTabs, current = CurrentTab(player, tabs) };
    }

    /// <summary>Shows another tab in the open vault. Null when it went through, else why not.</summary>
    public static async ValueTask<string?> SwitchAsync(Player player, int tab)
    {
        if (player.Account is not { } account || player.Vault is null || player.PlayerState.CurrentState != PlayerState.NpcDialogOpened)
        {
            return "closed";
        }

        var tabs = await TabsAsync(account.GetId()).ConfigureAwait(false);
        if (tab < 0 || tab > tabs.Count)
        {
            return "locked";
        }

        var switched = await player.RunPersistenceExclusiveAsync(async () =>
        {
            if (player.Vault is null)
            {
                return false;
            }

            account.Vault ??= player.PersistenceContext.CreateNew<ItemStorage>();
            if (tab == 0)
            {
                player.Vault = new Storage(InventoryConstants.WarehouseSize, account.Vault);
                return true;
            }

            var storage = await TabStorageAsync(player, tabs[tab - 1]).ConfigureAwait(false);
            player.Vault = new VaultTabStorage(storage, account.Vault, player.GameContext.Configuration.MaximumVaultMoney > 0 ? player.GameContext.Configuration.MaximumVaultMoney : int.MaxValue);
            return true;
        }).ConfigureAwait(false);
        if (!switched)
        {
            return "closed";
        }

        await player.InvokeViewPlugInAsync<IShowVaultPlugIn>(p => p.ShowVaultAsync()).ConfigureAwait(false);
        return null;
    }

    /// <summary>Gives the account one more tab, when it has less than the maximum. The tab, or 0 when it has them all.</summary>
    public static async ValueTask<int> AddAsync(Guid account)
    {
        await using var db = await OpenAsync().ConfigureAwait(false);
        await using var cmd = new NpgsqlCommand("SELECT mu_plugins.vault_tab_add(@account, @maximum)", db);
        cmd.Parameters.AddWithValue("account", account);
        cmd.Parameters.AddWithValue("maximum", MaximumTabs);
        return Convert.ToInt32(await cmd.ExecuteScalarAsync().ConfigureAwait(false));
    }

    /// <summary>Takes back a tab given by a purchase which was not saved; only an empty one that no storage holds yet.</summary>
    public static async ValueTask RemoveAsync(Guid account, int tab)
    {
        await using var db = await OpenAsync().ConfigureAwait(false);
        await using var cmd = new NpgsqlCommand(
            """DELETE FROM mu_plugins.vault_tab t WHERE t.account_id=@account AND t.tab=@tab AND NOT EXISTS (SELECT FROM data."ItemStorage" s WHERE s."Id"=t.storage_id)""", db);
        cmd.Parameters.AddWithValue("account", account);
        cmd.Parameters.AddWithValue("tab", (short)tab);
        await cmd.ExecuteNonQueryAsync().ConfigureAwait(false);
    }

    /// <summary>
    /// Makes the old extension (the second half of a main vault of 240 slots) the first extra tab, with its items in
    /// the same places. Runs when the player enters the game, before any vault is open.
    /// </summary>
    public static async ValueTask MigrateExtensionAsync(Player player)
    {
        if (player.Account is not { IsVaultExtended: true } account)
        {
            return;
        }

        await player.RunPersistenceExclusiveAsync(async () =>
        {
            if (!account.IsVaultExtended || player.Vault is not null)
            {
                return;
            }

            var tab = await AddAsync(account.GetId()).ConfigureAwait(false);
            if (tab == 0)
            {
                player.Logger.LogError("Vault tabs: the extension of {account} could not become a tab, all tabs are taken.", account.LoginName);
                return;
            }

            var tabs = await TabsAsync(account.GetId()).ConfigureAwait(false);
            var storage = await TabStorageAsync(player, tabs[tab - 1]).ConfigureAwait(false);
            account.Vault ??= player.PersistenceContext.CreateNew<ItemStorage>();
            var moved = account.Vault.Items.Where(item => item.ItemSlot >= InventoryConstants.WarehouseSize).ToList();
            foreach (var item in moved)
            {
                account.Vault.Items.Remove(item);
                item.ItemSlot -= InventoryConstants.WarehouseSize;
                storage.Items.Add(item);
            }

            account.IsVaultExtended = false;
            if (!await player.SaveProgressAsync().ConfigureAwait(false))
            {
                player.Logger.LogWarning("Vault tabs: the extension of {account} became tab {tab}, the save will follow.", account.LoginName, tab);
            }

            player.Logger.LogInformation("Vault tabs: the extension of {account} became tab {tab} with {count} items.", account.LoginName, tab, moved.Count);
        }).ConfigureAwait(false);
    }

    private static int? CurrentTab(Player player, IReadOnlyList<Guid> tabs)
    {
        if (player.Vault is not { } vault)
        {
            return null;
        }

        if (vault.ItemStorage is IIdentifiable shown)
        {
            var index = tabs.ToList().IndexOf(shown.Id);
            if (index >= 0)
            {
                return index + 1;
            }
        }

        return 0;
    }

    /// <summary>The storage ids of the account's extra tabs, in their order.</summary>
    private static async ValueTask<List<Guid>> TabsAsync(Guid account)
    {
        await using var db = await OpenAsync().ConfigureAwait(false);
        await using var cmd = new NpgsqlCommand("SELECT storage_id FROM mu_plugins.vault_tab WHERE account_id=@account ORDER BY tab", db);
        cmd.Parameters.AddWithValue("account", account);
        var tabs = new List<Guid>();
        await using var reader = await cmd.ExecuteReaderAsync().ConfigureAwait(false);
        while (await reader.ReadAsync().ConfigureAwait(false))
        {
            tabs.Add(reader.GetGuid(0));
        }

        return tabs;
    }

    /// <summary>
    /// The storage of a tab in the player's context: loaded once with its items, the way the marketplace hands an
    /// escrow box over, or made new (with the tab's id) the first time it opens.
    /// </summary>
    private static async ValueTask<ItemStorage> TabStorageAsync(Player player, Guid id)
    {
        var loaded = Storages.GetValue(player, _ => new Loaded());
        if (!ReferenceEquals(loaded.Context, player.PersistenceContext))
        {
            loaded.Context = player.PersistenceContext;
            loaded.Tabs.Clear();
        }

        if (loaded.Tabs.TryGetValue(id, out var known))
        {
            return known;
        }

        var configuration = player.GameContext.Configuration;
        ItemStorage? storage;
        using (var loader = player.GameContext.PersistenceContextProvider.CreateNewTypedContext(typeof(ItemStorage), true, configuration))
        {
            storage = await loader.GetByIdAsync<ItemStorage>(id).ConfigureAwait(false);
            if (storage is not null)
            {
                loader.Detach(storage);
                foreach (var item in storage.Items)
                {
                    loader.Detach(item);
                    Rehome(item, configuration);
                }
            }
        }

        if (storage is null)
        {
            storage = player.PersistenceContext.CreateNew<ItemStorage>();
            ((IIdentifiable)storage).Id = id;
        }
        else
        {
            player.PersistenceContext.Attach(storage);
        }

        loaded.Tabs[id] = storage;
        return storage;
    }

    /// <summary>The typed loader hands back copies of configuration rows; the game compares the ones of its configuration.</summary>
    private static void Rehome(Item item, GameConfiguration configuration)
    {
        if (item.Definition is { } definition)
        {
            item.Definition = SameAs(configuration.Items, definition);
        }

        var options = configuration.ItemOptions.SelectMany(o => o.PossibleOptions).ToList();
        foreach (var link in item.ItemOptions)
        {
            if (link.ItemOption is { } option)
            {
                link.ItemOption = SameAs(options, option);
            }
        }

        if (item.GetType().GetProperty("JoinedItemSetGroups")?.GetValue(item) is not IEnumerable joins)
        {
            return;
        }

        var setItems = configuration.ItemSetGroups.SelectMany(g => g.Items).ToList();
        foreach (var join in joins)
        {
            var property = join.GetType().GetProperty("ItemOfItemSet");
            if (property?.GetValue(join) is ItemOfItemSet current)
            {
                property.SetValue(join, SameAs(setItems, current));
            }
        }
    }

    private static T? SameAs<T>(IEnumerable<T> pool, T? instance)
        where T : class
    {
        if (instance is not IIdentifiable wanted)
        {
            return instance;
        }

        return pool.FirstOrDefault(candidate => candidate is IIdentifiable id && id.Id == wanted.Id) ?? instance;
    }

    private static async ValueTask<NpgsqlConnection> OpenAsync()
    {
        var db = new NpgsqlConnection(PlaytimeRewardsPlugIn.ConnectionString.Value);
        await db.OpenAsync().ConfigureAwait(false);
        return db;
    }

    private sealed class Loaded
    {
        public object? Context { get; set; }

        public Dictionary<Guid, ItemStorage> Tabs { get; } = [];
    }
}
