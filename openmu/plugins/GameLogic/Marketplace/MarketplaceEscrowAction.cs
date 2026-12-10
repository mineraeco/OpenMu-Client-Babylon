// <copyright file="MarketplaceEscrowAction.cs" company="MUnique">
// Licensed under the MIT License. See LICENSE file in the project root for full license information.
// </copyright>

namespace MUnique.OpenMU.GameLogic.Marketplace;

using System.Collections;
using System.Reflection;
using System.Text;
using Microsoft.Extensions.Logging;
using MUnique.OpenMU.DataModel;
using MUnique.OpenMU.DataModel.Configuration;
using MUnique.OpenMU.DataModel.Configuration.Items;
using MUnique.OpenMU.DataModel.Entities;
using MUnique.OpenMU.GameLogic.CashShop;
using MUnique.OpenMU.GameLogic.Views.CashShop;
using MUnique.OpenMU.GameLogic.Views.Inventory;
using MUnique.OpenMU.GameLogic.WaitingItems;
using MUnique.OpenMU.GameLogic.Views.Marketplace;
using MUnique.OpenMU.Persistence;

/// <summary>
/// Moves items and Zen between a player and marketplace escrow boxes.
/// </summary>
/// <remarks>
/// An escrow box is a plain <see cref="ItemStorage"/> row owned by no account. Every move
/// happens inside the acting player's own persistence context and lands with one
/// <see cref="Player.SaveProgressAsync"/>, so the item row changes owner in a single
/// transaction and nothing is ever written to an account whose live state somebody else holds.
/// The marketplace service reads the outcome back from the database; this code never calls it.
/// </remarks>
public class MarketplaceEscrowAction
{
    private const int MaximumMoney = 2_000_000_000;

    private static readonly byte[] Secret = ReadSecret();

    private static readonly PropertyInfo? StorageIdProperty = FindStorageIdProperty();

    /// <summary>
    /// Runs the operation the token names, after checking the token against the player.
    /// </summary>
    /// <param name="player">The player who sent the token.</param>
    /// <param name="tokenBytes">The token, as minted by the marketplace service.</param>
    public async ValueTask HandleAsync(Player player, ReadOnlyMemory<byte> tokenBytes)
    {
        var token = EscrowToken.TryParse(tokenBytes.Span, Secret);
        if (token is null)
        {
            await this.AnswerAsync(player, new EscrowResult(EscrowOperation.List, EscrowStatus.BadToken, Guid.Empty, Guid.Empty, null, 0)).ConfigureAwait(false);
            return;
        }

        var refusal = this.Check(player, token);
        if (refusal is { } status)
        {
            await this.AnswerAsync(player, new EscrowResult(token.Operation, status, token.ListingId, token.BoxId, null, 0)).ConfigureAwait(false);
            return;
        }

        EscrowResult result;
        try
        {
            result = await player.RunPersistenceExclusiveAsync(async () =>
            {
                await using var locked = await MarketplaceBoxLock.OpenAsync(token.BoxId).ConfigureAwait(false);
                var instruction = MarketplacePayoutPlugIn.Enabled
                    ? await MarketplacePayoutPlugIn.GetInstructionAsync(token).ConfigureAwait(false)
                    : null;
                if (token.ExpiresAt <= DateTimeOffset.UtcNow || (MarketplacePayoutPlugIn.Enabled && instruction is null))
                {
                    return new EscrowResult(token.Operation, EscrowStatus.Expired, token.ListingId, token.BoxId, null, 0);
                }

                if ((token.Operation == EscrowOperation.Buy && token.Currency == MarketCurrency.WCoinC) || token.LotCurrency == MarketCurrency.WCoinC)
                {
                    await player.ApplyPendingCashShopCoinGrantsAsync().ConfigureAwait(false);
                }

                using var shopLock = await player.ShopStorage!.StoreLock.LockAsync().ConfigureAwait(false);
                return token.Operation switch
                {
                    EscrowOperation.List when token.LotCurrency.HasValue => await this.ListLotAsync(player, token, token.LotCurrency.Value).ConfigureAwait(false),
                    EscrowOperation.List => await this.ListAsync(player, token).ConfigureAwait(false),
                    EscrowOperation.Cancel => await this.TakeOutAsync(player, token, 0).ConfigureAwait(false),
                    EscrowOperation.Buy => await this.TakeOutAsync(player, token, (int)token.Amount).ConfigureAwait(false),
                    // Collecting in game pays the character who clicks, so a full seller does not block the proceeds.
                    EscrowOperation.Collect => await this.CollectAsync(player, token).ConfigureAwait(false),
                    _ => new EscrowResult(token.Operation, EscrowStatus.BadToken, token.ListingId, token.BoxId, null, 0),
                };
            }).ConfigureAwait(false);
        }
        catch (Exception ex)
        {
            player.Logger.LogError(ex, "Marketplace escrow {Operation} failed for {Player}, listing {ListingId}", token.Operation, player, token.ListingId);
            result = new EscrowResult(token.Operation, EscrowStatus.Failed, token.ListingId, token.BoxId, null, 0);
        }

        await this.AnswerAsync(player, result).ConfigureAwait(false);
    }

    private static byte[] ReadSecret()
    {
        var configured = Environment.GetEnvironmentVariable("MARKETPLACE_ESCROW_SECRET");
        if (string.IsNullOrEmpty(configured))
        {
            // Without a secret no token can ever verify, so the escrow is simply off.
            return Array.Empty<byte>();
        }

        return Encoding.UTF8.GetBytes(configured);
    }

    private static PropertyInfo? FindStorageIdProperty()
    {
        var persistedItemType = AppDomain.CurrentDomain.GetAssemblies()
            .Where(a => a.GetName().Name == "MUnique.OpenMU.Persistence.EntityFramework")
            .SelectMany(a => a.GetTypes())
            .FirstOrDefault(t => t.Name == nameof(Item) && t.IsSubclassOf(typeof(Item)));
        return persistedItemType?.GetProperty("ItemStorageId");
    }

    private static bool IsBagSlot(byte slot)
        => slot >= InventoryConstants.EquippableSlotsCount && slot < InventoryConstants.FirstStoreItemSlotIndex;

    private static bool HasId(object entity, Guid expected)
        => entity is IIdentifiable identifiable && identifiable.Id == expected;

    /// <summary>
    /// The storage an item row points at, read straight off the persistence model. This is the
    /// one fact every move is decided on, because a deleted box cascades to whatever points at it.
    /// </summary>
    private static Guid? StorageIdOf(Item item)
        => StorageIdProperty?.GetValue(item) as Guid?;

    private static T? SameAs<T>(IEnumerable<T> pool, T? instance)
        where T : class
    {
        if (instance is not IIdentifiable wanted)
        {
            return instance;
        }

        return pool.FirstOrDefault(candidate => candidate is IIdentifiable id && id.Id == wanted.Id) ?? instance;
    }

    /// <summary>
    /// The typed loader hands back shallow copies of configuration rows. The game compares those by
    /// reference, so every one is swapped for the instance the game configuration already holds.
    /// </summary>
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

    private EscrowStatus? Check(Player player, EscrowToken token)
    {
        if (Secret.Length == 0 || StorageIdProperty is null)
        {
            return EscrowStatus.BadToken;
        }

        if (token.ExpiresAt < DateTimeOffset.UtcNow)
        {
            return EscrowStatus.Expired;
        }

        if (player.Account?.LoginName is not { } account
            || player.SelectedCharacter?.Name is not { } character
            || !account.Equals(token.Account, StringComparison.OrdinalIgnoreCase)
            || !character.Equals(token.Character, StringComparison.Ordinal))
        {
            return EscrowStatus.WrongPlayer;
        }

        if (player.IsTemplatePlayer)
        {
            return EscrowStatus.NotTradable;
        }

        if (player.PlayerState.CurrentState != PlayerState.EnteredWorld
            || player.Inventory is null
            || player.ShopStorage?.StoreOpen == true)
        {
            return EscrowStatus.NotInWorld;
        }

        return null;
    }

    /// <summary>
    /// Loads the box with its items and hands the graph to the player's context, the way a trade
    /// hands items over. A context rooted at <see cref="ItemStorage"/> is the one kind that reads
    /// player items by id: the configuration-aware contexts answer <see cref="Item"/> lookups from
    /// the merchant stores only, and a player's account context leaves the collection empty.
    /// </summary>
    private async ValueTask<(ItemStorage? Box, Item? Item)> AdoptAsync(Player player, EscrowToken token)
    {
        var configuration = player.GameContext.Configuration;
        using var loader = player.GameContext.PersistenceContextProvider.CreateNewTypedContext(typeof(ItemStorage), true, configuration);
        var box = await loader.GetByIdAsync<ItemStorage>(token.BoxId).ConfigureAwait(false);
        if (box is null)
        {
            return (null, null);
        }

        var item = token.ItemId == Guid.Empty ? null : box.Items.FirstOrDefault(i => HasId(i, token.ItemId));
        if (item is not null && StorageIdOf(item) != token.BoxId)
        {
            item = null;
        }

        loader.Detach(box);
        foreach (var boxed in box.Items)
        {
            loader.Detach(boxed);
            Rehome(boxed, configuration);
        }

        player.PersistenceContext.Attach(box);
        return (box, item);
    }

    private async ValueTask<EscrowResult> ListLotAsync(Player player, EscrowToken token, MarketCurrency currency)
    {
        EscrowResult Result(EscrowStatus status) => new(token.Operation, status, token.ListingId, token.BoxId, null, 0);
        var balance = currency == MarketCurrency.Zen ? player.Money : player.Account!.WCoinC;
        if (token.Fee is < 0 or > MaximumMoney || player.Money < token.Fee
            || balance < token.LotAmount + (currency == MarketCurrency.Zen ? token.Fee : 0))
        {
            return Result(EscrowStatus.NotEnoughMoney);
        }

        var (existing, _) = await this.AdoptAsync(player, token).ConfigureAwait(false);
        if (existing is not null)
        {
            player.PersistenceContext.Detach(existing);
            return Result(EscrowStatus.BoxGone);
        }

        var box = player.PersistenceContext.CreateNew<ItemStorage>();
        ((IIdentifiable)box).Id = token.BoxId;
        box.Money = -token.LotAmount;
        MarketPayment.ChangeBalance(player, currency, -token.LotAmount);
        player.Money -= (int)token.Fee;
        if (!await SaveEscrowAsync(player, token).ConfigureAwait(false))
        {
            MarketPayment.ChangeBalance(player, currency, token.LotAmount);
            player.Money += (int)token.Fee;
            await player.PersistenceContext.DeleteAsync(box).ConfigureAwait(false);
            return Result(EscrowStatus.Failed);
        }

        player.PersistenceContext.Detach(box);
        if (currency == MarketCurrency.WCoinC)
            await player.InvokeViewPlugInAsync<ICashShopViewPlugIn>(p => p.ShowPointsAsync(player.Account!)).ConfigureAwait(false);
        return Result(EscrowStatus.Ok);
    }

    private async ValueTask<EscrowResult> ListAsync(Player player, EscrowToken token)
    {
        var inventory = player.Inventory!;
        if (!IsBagSlot(token.Slot) || inventory.GetItem(token.Slot) is not { } item)
        {
            return new EscrowResult(token.Operation, EscrowStatus.NoSuchItem, token.ListingId, token.BoxId, null, 0);
        }

        if (item.Definition is null || item.Definition.IsBoundToCharacter
            || IsWCoinShopGear(player.GameContext.Configuration, item.Definition)
            || (token.Currency.Jewel() is { } jewel && MarketPayment.Units(item, jewel, MarketPayment.Mix(player.GameContext.Configuration, jewel)) > 0))
        {
            return new EscrowResult(token.Operation, EscrowStatus.NotTradable, token.ListingId, token.BoxId, null, 0);
        }

        if (token.Fee < 0 || token.Fee > MaximumMoney || player.Money < token.Fee)
        {
            return new EscrowResult(token.Operation, EscrowStatus.NotEnoughMoney, token.ListingId, token.BoxId, null, 0);
        }

        var context = player.PersistenceContext;
        await MarketplacePayoutPlugIn.RecordItemAsync(player, token.ListingId, item).ConfigureAwait(false);
        var box = context.CreateNew<ItemStorage>();
        if (box is IIdentifiable identifiable)
        {
            // The service minted the box id before the move, so a box it never hears about is still findable.
            identifiable.Id = token.BoxId;
        }

        var slot = item.ItemSlot;
        await inventory.RemoveItemAsync(item).ConfigureAwait(false);
        item.ItemSlot = 0;
        box.Items.Add(item);
        var fee = (int)token.Fee;
        player.Money -= fee;

        if (!await SaveEscrowAsync(player, token, item).ConfigureAwait(false))
        {
            // Nothing reached the database; put everything back the way it was.
            box.Items.Remove(item);
            await inventory.AddItemAsync(slot, item).ConfigureAwait(false);
            player.Money += fee;
            await context.DeleteAsync(box).ConfigureAwait(false);
            return new EscrowResult(token.Operation, EscrowStatus.Failed, token.ListingId, token.BoxId, null, 0);
        }

        await player.InvokeViewPlugInAsync<IItemRemovedPlugIn>(p => p.RemoveItemAsync(slot)).ConfigureAwait(false);

        // The box is not this player's any more: another session may move its item or its money
        // while this one is still logged in, and a tracked stale copy would write over that.
        context.Detach(item);
        context.Detach(box);
        return new EscrowResult(token.Operation, EscrowStatus.Ok, token.ListingId, token.BoxId, item, fee);
    }

    /// <summary>
    /// MekkaMU: the pets, equipment, accessories and mascots of the WCoin shop stay with the account
    /// that bought them, so they can't be listed. What can be equipped is what the rule covers; the
    /// shop's jewel bundles, talismans and certificates are sold on the marketplace like any item.
    /// </summary>
    /// <remarks>
    /// An item doesn't remember where it came from, so the rule goes by its definition: an equippable
    /// definition which any package of the shop delivers, whether it's on sale right now or not.
    /// </remarks>
    internal static bool IsWCoinShopGear(GameConfiguration configuration, ItemDefinition definition)
    {
        if (definition.ItemSlot is null || configuration.CashShopConfiguration is not { } shop)
        {
            return false;
        }

        return shop.Packages.Any(package => package.Products.Any(product =>
            product.ItemDefinition is { } sold && sold.Group == definition.Group && sold.Number == definition.Number));
    }

    /// <summary>
    /// Cancel and buy are the same move: the item leaves the box for the player's bag. A buy also
    /// pays, and leaves the seller's share in the box.
    /// </summary>
    private async ValueTask<EscrowResult> TakeOutAsync(Player player, EscrowToken token, int price)
    {
        if (price < 0 || token.Amount > MaximumMoney || token.Fee < 0 || token.Fee > token.Amount || token.ItemId == Guid.Empty)
        {
            return new EscrowResult(token.Operation, EscrowStatus.BadToken, token.ListingId, token.BoxId, null, 0);
        }

        var jewel = token.Currency.Jewel();
        var mix = jewel is { } currency ? MarketPayment.Mix(player.GameContext.Configuration, currency) : null;
        var payment = jewel is { } identifier && price > 0
            ? MarketPayment.Select(player.Inventory!.Items.Where(i => IsBagSlot(i.ItemSlot)), identifier, mix, price)
            : [];
        if (payment is null || (jewel is not null && token.Fee != 0)
            || (token.Currency == MarketCurrency.Zen && player.Money < price)
            || (token.Currency == MarketCurrency.WCoinC && player.Account!.WCoinC < price))
        {
            return new EscrowResult(token.Operation, EscrowStatus.NotEnoughMoney, token.ListingId, token.BoxId, null, 0);
        }

        var context = player.PersistenceContext;
        var (box, item) = await this.AdoptAsync(player, token).ConfigureAwait(false);
        var lot = token.LotCurrency;
        if (box is null || (lot.HasValue ? box.Money != -token.LotAmount || box.Items.Count != 0 || token.ItemId != token.BoxId : item is null))
        {
            if (box is not null)
            {
                context.Detach(box);
            }

            return new EscrowResult(token.Operation, EscrowStatus.BoxGone, token.ListingId, token.BoxId, null, 0);
        }

        if (lot.HasValue)
        {
            var balance = lot == MarketCurrency.Zen ? player.Money : player.Account!.WCoinC;
            var cap = lot == MarketCurrency.Zen ? player.GameContext.Configuration.MaximumInventoryMoney : int.MaxValue;
            if ((long)balance + token.LotAmount > cap)
            {
                context.Detach(box);
                return new EscrowResult(token.Operation, EscrowStatus.MoneyCap, token.ListingId, token.BoxId, null, 0);
            }
        }

        var inventory = player.Inventory!;
        var change = payment.Sum(c => c.Units) - (jewel is null ? 0 : price);
        var split = change > 0 ? payment.First(c => c.Units > change) : null;
        var originalDefinition = split?.Item.Definition;
        var originalLevel = split?.Item.Level ?? 0;
        var looseProceeds = new List<Item>();
        var buyerChange = new List<Item>();
        foreach (var coin in payment)
        {
            await inventory.RemoveItemAsync(coin.Item).ConfigureAwait(false);
            coin.Item.ItemSlot = checked((byte)(box.Items.Count + (lot.HasValue ? 1 : 0)));
            box.Items.Add(coin.Item);
        }

        Item NewSingle()
        {
            var single = context.CreateNew<Item>();
            single.Definition = mix!.SingleJewel!;
            single.Durability = 1;
            return single;
        }

        async ValueTask RestorePaymentAsync()
        {
            foreach (var single in buyerChange)
            {
                await inventory.RemoveItemAsync(single).ConfigureAwait(false);
                await context.DeleteAsync(single).ConfigureAwait(false);
            }

            foreach (var single in looseProceeds)
            {
                box.Items.Remove(single);
                await context.DeleteAsync(single).ConfigureAwait(false);
            }

            if (split is not null)
            {
                split.Item.Definition = originalDefinition;
                split.Item.Level = originalLevel;
            }

            foreach (var coin in payment)
            {
                box.Items.Remove(coin.Item);
                await inventory.AddItemAsync(coin.Slot, coin.Item).ConfigureAwait(false);
            }
        }

        if (item is not null) box.Items.Remove(item);
        var fits = item is null || await inventory.AddItemAsync(item).ConfigureAwait(false);
        if (fits && split is not null)
        {
            // Reuse the split bundle's identity for the first loose jewel of the seller.
            split.Item.Definition = mix!.SingleJewel!;
            split.Item.Level = 0;
            for (var i = 1; i < split.Units - change; i++)
            {
                var single = NewSingle();
                single.ItemSlot = checked((byte)(box.Items.Count + 1));
                box.Items.Add(single);
                looseProceeds.Add(single);
            }

            for (var i = 0; i < change; i++)
            {
                var single = NewSingle();
                if (!await inventory.AddItemAsync(single).ConfigureAwait(false))
                {
                    await context.DeleteAsync(single).ConfigureAwait(false);
                    if (item is not null) await inventory.RemoveItemAsync(item).ConfigureAwait(false);
                    fits = false;
                    break;
                }

                buyerChange.Add(single);
            }
        }

        if (!fits)
        {
            await RestorePaymentAsync().ConfigureAwait(false);
            if (item is not null) { box.Items.Add(item); context.Detach(item); }
            context.Detach(box);
            return new EscrowResult(token.Operation, EscrowStatus.NoRoom, token.ListingId, token.BoxId, null, 0);
        }

        if (lot.HasValue) MarketPayment.ChangeBalance(player, lot.Value, token.LotAmount);
        var proceeds = (int)(token.Amount - token.Fee);
        if (price > 0)
        {
            // The seller's share waits in the box until they collect it; the commission is burned.
            MarketPayment.ChangeBalance(player, token.Currency, -price);
            box.Money = proceeds;
        }
        else
        {
            await context.DeleteAsync(box).ConfigureAwait(false);
        }

        if (!await SaveEscrowAsync(player, token, item).ConfigureAwait(false))
        {
            if (item is not null) await inventory.RemoveItemAsync(item).ConfigureAwait(false);
            if (lot.HasValue) MarketPayment.ChangeBalance(player, lot.Value, -token.LotAmount);
            MarketPayment.ChangeBalance(player, token.Currency, price);
            await RestorePaymentAsync().ConfigureAwait(false);
            if (item is not null) context.Detach(item);
            context.Detach(box);
            return new EscrowResult(token.Operation, EscrowStatus.Failed, token.ListingId, token.BoxId, null, 0);
        }

        foreach (var coin in payment)
        {
            context.Detach(coin.Item);
            await player.InvokeViewPlugInAsync<IItemRemovedPlugIn>(p => p.RemoveItemAsync(coin.Slot)).ConfigureAwait(false);
        }

        foreach (var single in looseProceeds)
        {
            context.Detach(single);
        }

        foreach (var single in buyerChange)
        {
            await player.InvokeViewPlugInAsync<IItemAppearPlugIn>(p => p.ItemAppearAsync(single)).ConfigureAwait(false);
        }

        if ((price > 0 && token.Currency == MarketCurrency.WCoinC) || lot == MarketCurrency.WCoinC)
        {
            await player.InvokeViewPlugInAsync<ICashShopViewPlugIn>(p => p.ShowPointsAsync(player.Account!)).ConfigureAwait(false);
        }

        if (item is not null) await player.InvokeViewPlugInAsync<IItemAppearPlugIn>(p => p.ItemAppearAsync(item)).ConfigureAwait(false);
        if (price > 0)
        {
            context.Detach(box);
        }

        return new EscrowResult(token.Operation, EscrowStatus.Ok, token.ListingId, token.BoxId, item, price);
    }

    internal async ValueTask<EscrowResult> CollectAsync(Player player, EscrowToken token, string? recipientName = null, Guid? inventoryId = null)
    {
        if (token.ItemId == Guid.Empty)
        {
            return new EscrowResult(token.Operation, EscrowStatus.BadToken, token.ListingId, token.BoxId, null, 0);
        }

        var context = player.PersistenceContext;
        var (box, item) = await this.AdoptAsync(player, token).ConfigureAwait(false);
        if (box is null)
        {
            return new EscrowResult(token.Operation, EscrowStatus.BoxGone, token.ListingId, token.BoxId, null, 0);
        }

        var jewel = token.Currency.Jewel();
        var gems = box.Items.ToList();
        if (item is not null || (jewel is { } identifier
                ? !ValidJewelProceeds(gems, identifier, token.Amount, player.GameContext.Configuration)
                : gems.Count != 0))
        {
            foreach (var gem in gems)
            {
                context.Detach(gem);
            }

            // Something still points at the box: not sold. Deleting it now would take the item with it.
            context.Detach(box);
            return new EscrowResult(token.Operation, EscrowStatus.NotSold, token.ListingId, token.BoxId, null, 0);
        }

        var amount = box.Money;
        if (amount < 0 || amount != token.Amount)
        {
            context.Detach(box);
            return new EscrowResult(token.Operation, EscrowStatus.BoxGone, token.ListingId, token.BoxId, null, 0);
        }

        var recipient = recipientName is null ? player.SelectedCharacter : player.Account?.Characters.FirstOrDefault(c => inventoryId is { } id ? c.Inventory is IIdentifiable storage && storage.Id == id : c.Name == recipientName);
        if (recipient?.Inventory is null
            || (token.Currency == MarketCurrency.Zen && (long)recipient.Inventory.Money + amount > player.GameContext.Configuration.MaximumInventoryMoney)
            || (token.Currency == MarketCurrency.WCoinC && (long)player.Account!.WCoinC + amount > int.MaxValue))
        {
            context.Detach(box);
            return new EscrowResult(token.Operation, EscrowStatus.MoneyCap, token.ListingId, token.BoxId, null, 0);
        }

        var waiting = new List<WaitingItem>();
        foreach (var gem in gems)
        {
            box.Items.Remove(gem);
            var entry = context.CreateNew<WaitingItem>();
            entry.Item = gem;
            entry.AddedAt = DateTime.UtcNow;
            recipient.WaitingItems.Add(entry);
            waiting.Add(entry);
        }

        box.Money = 0;
        await context.DeleteAsync(box).ConfigureAwait(false);
        void Credit(int value)
        {
            if (jewel is not null)
            {
                return;
            }

            if (token.Currency == MarketCurrency.WCoinC)
            {
                player.Account!.WCoinC += value;
            }
            else if (recipient == player.SelectedCharacter)
            {
                player.Money += value;
            }
            else
            {
                recipient.Inventory.Money += value;
            }
        }

        Credit(amount);
        if (!await SaveEscrowAsync(player, token).ConfigureAwait(false))
        {
            Credit(-amount);
            foreach (var entry in waiting)
            {
                var gem = entry.Item!;
                entry.Item = null;
                recipient.WaitingItems.Remove(entry);
                await context.DeleteAsync(entry).ConfigureAwait(false);
                context.Detach(gem);
            }

            context.Detach(box);
            return new EscrowResult(token.Operation, EscrowStatus.Failed, token.ListingId, token.BoxId, null, 0);
        }

        if (jewel is not null && recipient == player.SelectedCharacter)
        {
            await player.DeliverWaitingItemsAsync().ConfigureAwait(false);
            await player.SaveProgressAsync().ConfigureAwait(false);
        }
        else if (token.Currency == MarketCurrency.WCoinC)
        {
            await player.InvokeViewPlugInAsync<ICashShopViewPlugIn>(p => p.ShowPointsAsync(player.Account!)).ConfigureAwait(false);
        }

        return new EscrowResult(token.Operation, EscrowStatus.Ok, token.ListingId, token.BoxId, null, amount);
    }

    private static bool ValidJewelProceeds(List<Item> gems, ItemIdentifier jewel, long amount, GameConfiguration configuration)
    {
        var mix = MarketPayment.Mix(configuration, jewel);
        var units = gems.Select(g => g.ItemSlot == 0 ? 0 : MarketPayment.Units(g, jewel, mix)).ToArray();
        return units.All(n => n > 0) && units.Sum() == amount;
    }

    private static async ValueTask<bool> SaveEscrowAsync(Player player, EscrowToken token, Item? item = null)
    {
        try
        {
            return await player.SaveProgressAsync().ConfigureAwait(false);
        }
        catch (PersistenceConflictException ex)
        {
            player.Logger.LogWarning(ex, "Database rejected marketplace {Operation} for listing {Listing}.", token.Operation, token.ListingId);
            return false;
        }
        catch (Exception ex)
        {
            player.Logger.LogWarning(ex, "Verifying the outcome of marketplace listing {Listing}.", token.ListingId);
            var destination = token.Operation == EscrowOperation.List ? token.BoxId : ((IIdentifiable)player.SelectedCharacter!.Inventory!).Id;
            var itemId = item is IIdentifiable stored ? stored.Id : token.ItemId;
            // Keep the player's persistence gate until the outcome is known. Later saves must not guess at a refund.
            while (true)
            {
                try
                {
                    return await MarketplaceBoxLock.WasSavedAsync(token, itemId, destination).ConfigureAwait(false);
                }
                catch (Exception unavailable) when (unavailable is TimeoutException or Npgsql.NpgsqlException { IsTransient: true })
                {
                    await Task.Delay(TimeSpan.FromSeconds(2)).ConfigureAwait(false);
                }
            }
        }
    }

    private ValueTask AnswerAsync(Player player, EscrowResult result)
        => player.InvokeViewPlugInAsync<IMarketplaceEscrowResultPlugIn>(p => p.ShowEscrowResultAsync(result));
}
