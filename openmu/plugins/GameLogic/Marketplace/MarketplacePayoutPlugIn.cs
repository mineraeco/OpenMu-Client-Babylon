// <copyright file="MarketplacePayoutPlugIn.cs" company="MUnique">
// Licensed under the MIT License. See LICENSE file in the project root for full license information.
// </copyright>

namespace MUnique.OpenMU.GameLogic.Marketplace;

using System.Net.Http.Headers;
using MUnique.OpenMU.DataModel.Entities;
using MUnique.OpenMU.GameServer.RemoteView;
using MUnique.OpenMU.Interfaces;
using System.Net.Http.Json;
using System.Runtime.CompilerServices;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using System.Text;
using Microsoft.Extensions.Logging;
using MUnique.OpenMU.GameLogic.PlugIns;
using MUnique.OpenMU.PlugIns;

/// <summary>Delivers sold escrow boxes to the listing character in the standalone server.</summary>
[PlugIn]
[Display(Name = "Automatic Marketplace Payout", Description = "Credits sold escrow boxes to online and offline characters.")]
[Guid("d2b54b61-1765-402e-bbf2-8de344db756c")]
public sealed class MarketplacePayoutPlugIn : IPeriodicTaskPlugIn
{
    private static readonly ConditionalWeakTable<GameContext, object> Contexts = new();
    private static readonly HttpClient Service = CreateClient();
    private static readonly byte[] Secret = Encoding.UTF8.GetBytes(Environment.GetEnvironmentVariable("MARKETPLACE_ESCROW_SECRET") ?? string.Empty);
    private static readonly SemaphoreSlim Worker = new(1);
    private static long nextRun;

    private static bool Automatic { get; } = Environment.GetEnvironmentVariable("MARKETPLACE_AUTO_PAYOUT") == "true";

    internal static bool Enabled { get; } = Automatic || Environment.GetEnvironmentVariable("MARKETPLACE_SERVICE") == "true";

    /// <inheritdoc />
    public async ValueTask ExecuteTaskAsync(GameContext gameContext)
    {
        if (!Enabled || gameContext is not IGameServerContext server)
        {
            return;
        }

        Contexts.GetValue(gameContext, _ => new object());
        if (Environment.TickCount64 < Volatile.Read(ref nextRun) || !await Worker.WaitAsync(0).ConfigureAwait(false))
        {
            return;
        }

        var log = gameContext.LoggerFactory.CreateLogger<MarketplacePayoutPlugIn>();
        try
        {
            Volatile.Write(ref nextRun, Environment.TickCount64 + 5000);
            var jobs = Automatic ? await Service.GetFromJsonAsync<Payout[]>("/internal/market/payouts").ConfigureAwait(false) : null;
            foreach (var job in jobs ?? [])
            {
                try
                {
                    var token = EscrowToken.TryParse(Convert.FromHexString(job.Token), Secret);
                    if (token?.Operation == EscrowOperation.Collect && token.ExpiresAt > DateTimeOffset.UtcNow)
                    {
                        await DeliverAsync(server, token, job.InventoryId).ConfigureAwait(false);
                        using var receipt = await Service.PostAsync($"/internal/market/payouts/{token.ListingId:D}/settle", null).ConfigureAwait(false);
                        receipt.EnsureSuccessStatusCode();
                    }
                }
                catch (Exception ex)
                {
                    log.LogWarning(ex, "Marketplace payout will retry.");
                }
            }

            await AnnounceAsync().ConfigureAwait(false);
        }
        catch (Exception ex)
        {
            log.LogWarning(ex, "Marketplace payout queue unavailable.");
        }
        finally
        {
            Worker.Release();
        }
    }

    /// <inheritdoc />
    public void ForceStart() => Volatile.Write(ref nextRun, 0);

    internal static async ValueTask<Instruction?> GetInstructionAsync(EscrowToken token)
    {
        var state = token.Operation switch
        {
            EscrowOperation.List => "pending",
            EscrowOperation.Buy => "claimed",
            EscrowOperation.Cancel => "returning",
            EscrowOperation.Collect => "sold",
            _ => null,
        };
        if (state is null)
        {
            return null;
        }

        var row = await Service.GetFromJsonAsync<Instruction>($"/internal/market/operation/{token.ListingId:D}").ConfigureAwait(false);
        return row?.State == state && row.BoxId == token.BoxId && row.Account == token.Account
            && (token.Operation is EscrowOperation.Cancel or EscrowOperation.Collect || row.Character == token.Character) ? row : null;
    }

    private static readonly System.Resources.ResourceManager Text = new(
        "MUnique.OpenMU.GameLogic.Marketplace.MarketText", typeof(MarketplacePayoutPlugIn).Assembly);

    private static Guid? awaitingAnnouncementAck;

    internal static async ValueTask RecordItemAsync(Player player, Guid listingId, Item item)
    {
        if (Enabled && ItemLink(player, item) is { } link)
        {
            using var response = await Service.PutAsJsonAsync($"/internal/market/item-link/{listingId:D}", new { link }).ConfigureAwait(false);
            response.EnsureSuccessStatusCode();
        }
    }

    private static string? ItemLink(Player player, Item item)
    {
        if (player.ViewPlugIns.GetPlugIn<IItemSerializer>() is not { NeededSpace: 12 } serializer)
        {
            return null;
        }

        var bytes = new byte[serializer.NeededSpace];
        return serializer.SerializeItem(bytes, item) == bytes.Length
            ? Convert.ToBase64String(bytes).Replace('+', '-').Replace('/', '_') : null;
    }

    private static async ValueTask AnnounceAsync()
    {
        var announcements = await Service.GetFromJsonAsync<Announcement[]>("/internal/market/announcements").ConfigureAwait(false);
        foreach (var notice in announcements ?? [])
        {
            if (awaitingAnnouncementAck != notice.Id)
            {
                var linkedItem = notice.LotAmount is null && notice.ItemLink is null ? await FindAnnouncedItemAsync(notice).ConfigureAwait(false) : null;
                foreach (var (context, _) in Contexts)
                {
                    var item = context.Configuration.Items.FirstOrDefault(d => d.Group == notice.ItemGroup && d.Number == notice.ItemNumber);
                    if (item is null && notice.LotAmount is null)
                    {
                        continue;
                    }

                    foreach (var player in await context.GetPlayersAsync().ConfigureAwait(false))
                    {
                        if (player.SelectedCharacter is null || player.IsTemplatePlayer)
                        {
                            continue;
                        }

                        var name = notice.LotAmount is int units ? $"{units:N0} {(notice.ItemNumber == 0 ? "Zen" : "WCoin C")}" : item!.Name.GetTranslation(player.Culture)?.Split(';').FirstOrDefault() ?? item.GetNameForLevel(notice.Level);
                        if (notice.Level > 0)
                        {
                            name += $" +{notice.Level}";
                        }

                        var link = notice.ItemLink ?? (linkedItem is null ? null : ItemLink(player, linkedItem));
                        if (link is not null)
                        {
                            name = "{" + link + "}";
                        }

                        var key = notice.Currency is null ? "Negotiable" : "Listed";
                        var format = new LocalizedString(Text.GetString(key)).GetTranslation(player.Culture)!;
                        var unit = notice.Currency?.ToLowerInvariant() switch
                        {
                            "zen" => "Zen",
                            "wcoinc" => "WCoin C",
                            { } currency => char.ToUpperInvariant(currency[0]) + currency[1..],
                            _ => string.Empty,
                        };
                        await player.ShowBlueMessageAsync(string.Format(player.Culture, format, notice.Seller, name, notice.Price, unit)).ConfigureAwait(false);
                    }
                }

                awaitingAnnouncementAck = notice.Id;
            }

            using var ack = await Service.PostAsync($"/internal/market/announcements/{notice.Id:D}", null).ConfigureAwait(false);
            ack.EnsureSuccessStatusCode();
            awaitingAnnouncementAck = null;
        }
    }

    private static async ValueTask<Item?> FindAnnouncedItemAsync(Announcement notice)
    {
        foreach (var (context, _) in Contexts)
        {
            if (notice.BoxId is { } id)
            {
                using var loader = context.PersistenceContextProvider.CreateNewTypedContext(typeof(ItemStorage), true, context.Configuration);
                var box = await loader.GetByIdAsync<ItemStorage>(id).ConfigureAwait(false);
                return box?.Items.FirstOrDefault(i => i.Definition?.Group == notice.ItemGroup && i.Definition.Number == notice.ItemNumber);
            }

            if (notice.Slot is { } slot)
            {
                var players = await context.GetPlayersAsync().ConfigureAwait(false);
                var item = players.FirstOrDefault(p => p.Name == notice.Seller)?.Inventory?.GetItem(slot);
                if (item?.Definition?.Group == notice.ItemGroup && item.Definition.Number == notice.ItemNumber)
                {
                    return item;
                }
            }
        }

        return null;
    }

    private static HttpClient CreateClient()
    {
        var client = new HttpClient { BaseAddress = new Uri("http://127.0.0.1:" + (Environment.GetEnvironmentVariable("MARKETPLACE_API_PORT") ?? "3300")), Timeout = TimeSpan.FromSeconds(5) };
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", Environment.GetEnvironmentVariable("MARKETPLACE_ESCROW_SECRET"));
        return client;
    }

    private static async ValueTask DeliverAsync(IGameServerContext server, EscrowToken token, Guid? inventoryId)
    {
        foreach (var (context, _) in Contexts)
        {
            foreach (var player in await context.GetPlayersAsync().ConfigureAwait(false))
            {
                if (player.Account?.LoginName != token.Account)
                {
                    continue;
                }

                await player.RunPersistenceExclusiveAsync(async () =>
                {
                    if (player.SelectedCharacter is null || player.IsTemplatePlayer)
                    {
                        return;
                    }

                    await using var locked = await MarketplaceBoxLock.OpenAsync(token.BoxId).ConfigureAwait(false);
                    using var shop = await player.ShopStorage!.StoreLock.LockAsync().ConfigureAwait(false);
                    await new MarketplaceEscrowAction().CollectAsync(player, token, token.Character, inventoryId).ConfigureAwait(false);
                }).ConfigureAwait(false);
                return;
            }
        }

        var reservation = RandomNumberGenerator.GetInt32(256, int.MaxValue);
        if (!await server.LoginServer.TryReserveAccountAsync(token.Account, reservation).ConfigureAwait(false))
        {
            return;
        }

        try
        {
            // A Helper registers its sentinel before releasing its human session's login reservation.
            if (Contexts.Any(pair => pair.Key.OfflinePlayerManager.TryGetPlayer(token.Account, out _)))
            {
                return;
            }

            await using var box = await MarketplaceBoxLock.OpenAsync(token.BoxId).ConfigureAwait(false);
            await box.CreditOfflineAsync(token, inventoryId).ConfigureAwait(false);
        }
        finally
        {
            await server.LoginServer.ReleaseAccountReservationAsync(token.Account, reservation).ConfigureAwait(false);
        }
    }

    private sealed record Payout(string Token, Guid? InventoryId);

    internal sealed record Instruction(string State, Guid BoxId, string Account, string Character, Guid? InventoryId);

    private sealed record Announcement(Guid Id, string Seller, int ItemGroup, int ItemNumber, byte Level, int Price, string? Currency, Guid? BoxId, byte? Slot, string? ItemLink, int? LotAmount);
}
