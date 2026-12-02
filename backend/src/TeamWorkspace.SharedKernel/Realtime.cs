using System.Collections.Concurrent;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using System.Security.Claims;

namespace TeamWorkspace.SharedKernel;

/// <summary>Kiểm tra user có quyền xem/sửa một Wiki page trước khi cho join realtime group.</summary>
public interface IPageRealtimeAccess
{
    Task<bool> CanAccessPageAsync(Guid userId, Guid pageId, CancellationToken ct);
}

/// <summary>Hub realtime — mỗi user join group theo id của mình để nhận thông báo trực tiếp.</summary>
[Authorize]
public sealed class NotificationsHub(IServiceProvider services, ILogger<NotificationsHub> log) : Hub
{
    private sealed record PresenceEntry(string ConnectionId, string UserId, string DisplayName, string? AvatarUrl, string PageId);
    private static readonly ConcurrentDictionary<string, PresenceEntry> PresenceByConnection = new();

    public override async Task OnConnectedAsync()
    {
        var uid = Context.User?.FindFirst("sub")?.Value ?? Context.User?.FindFirst(ClaimTypes.NameIdentifier)?.Value;
        if (!string.IsNullOrEmpty(uid)) await Groups.AddToGroupAsync(Context.ConnectionId, "u-" + uid);
        await base.OnConnectedAsync();
    }

    /// <summary>Presence Wiki — client báo đang xem một trang; server broadcast roster cho các client cùng trang.</summary>
    public async Task<bool> JoinPage(string pageId, string displayName, string? avatarUrl)
    {
        if (string.IsNullOrWhiteSpace(pageId) || pageId.Length > 64) return false;
        var uid = Context.User?.FindFirst("sub")?.Value ?? Context.User?.FindFirst(ClaimTypes.NameIdentifier)?.Value ?? Context.ConnectionId;
        if (Guid.TryParse(pageId, out var pageGuid) && Guid.TryParse(uid, out var userGuid))
        {
            var access = services.GetRequiredService<IPageRealtimeAccess>();
            if (!await access.CanAccessPageAsync(userGuid, pageGuid, Context.ConnectionAborted))
            {
                log.LogInformation("Realtime JoinPage denied for user {UserId} page {PageId}", userGuid, pageGuid);
                return false;
            }
        }
        else
        {
            log.LogInformation("Realtime JoinPage invalid identity/page. uid claim present: {HasUid}, page: {PageId}", !string.IsNullOrEmpty(uid), pageId);
            return false;
        }
        if (PresenceByConnection.TryGetValue(Context.ConnectionId, out var previous) && previous.PageId != pageId)
        {
            await Groups.RemoveFromGroupAsync(Context.ConnectionId, "page-" + previous.PageId);
            PresenceByConnection.TryRemove(Context.ConnectionId, out _);
            await BroadcastPresence(previous.PageId);
        }
        var safeName = string.IsNullOrWhiteSpace(displayName) ? "Thành viên" : displayName[..Math.Min(displayName.Length, 80)];
        PresenceByConnection[Context.ConnectionId] = new PresenceEntry(Context.ConnectionId, uid, safeName, avatarUrl, pageId);
        await Groups.AddToGroupAsync(Context.ConnectionId, "page-" + pageId);
        await BroadcastPresence(pageId);
        return true;
    }

    public async Task LeavePage(string pageId)
    {
        if (string.IsNullOrWhiteSpace(pageId)) return;
        await Groups.RemoveFromGroupAsync(Context.ConnectionId, "page-" + pageId);
        PresenceByConnection.TryRemove(Context.ConnectionId, out _);
        await BroadcastPresence(pageId);
    }

    public override async Task OnDisconnectedAsync(Exception? exception)
    {
        if (PresenceByConnection.TryRemove(Context.ConnectionId, out var previous))
            await BroadcastPresence(previous.PageId);
        await base.OnDisconnectedAsync(exception);
    }

    /// <summary>Relay incremental CRDT update cho Wiki. Server không parse binary state — merge/authority nằm ở client Yjs.</summary>
    public async Task BroadcastPageUpdate(string pageId, string updateBase64)
    {
        if (!IsValidPagePayload(pageId, updateBase64, 256_000)) return;
        if (!PresenceByConnection.TryGetValue(Context.ConnectionId, out var entry) || entry.PageId != pageId) return;
        await Clients.OthersInGroup("page-" + pageId).SendAsync("event", "page-update", new
        {
            pageId,
            editorId = entry.UserId,
            editorName = entry.DisplayName,
            update = updateBase64,
            at = DateTimeOffset.UtcNow,
        });
    }

    /// <summary>Client mới join gửi state vector; peer online sẽ trả diff update tương ứng.</summary>
    public async Task RequestPageSync(string pageId, string stateVectorBase64)
    {
        if (!IsValidPagePayload(pageId, stateVectorBase64, 128_000)) return;
        if (!PresenceByConnection.TryGetValue(Context.ConnectionId, out var entry) || entry.PageId != pageId) return;
        await Clients.OthersInGroup("page-" + pageId).SendAsync("event", "page-sync-request", new
        {
            pageId,
            requesterConnectionId = Context.ConnectionId,
            requesterId = entry.UserId,
            stateVector = stateVectorBase64,
        });
    }

    /// <summary>Peer trả diff update cho sync request. Broadcast cả group là an toàn vì CRDT update idempotent.</summary>
    public async Task SendPageSync(string pageId, string updateBase64)
    {
        if (!IsValidPagePayload(pageId, updateBase64, 1_500_000)) return;
        if (!PresenceByConnection.TryGetValue(Context.ConnectionId, out var entry) || entry.PageId != pageId) return;
        await Clients.OthersInGroup("page-" + pageId).SendAsync("event", "page-sync-response", new
        {
            pageId,
            peerId = entry.UserId,
            update = updateBase64,
            at = DateTimeOffset.UtcNow,
        });
    }

    private static bool IsValidPagePayload(string pageId, string payload, int maxLength) =>
        !string.IsNullOrWhiteSpace(pageId) && pageId.Length <= 64 &&
        !string.IsNullOrWhiteSpace(payload) && payload.Length <= maxLength;

    private async Task BroadcastPresence(string pageId)
    {
        var users = PresenceByConnection.Values
            .Where(x => x.PageId == pageId)
            .GroupBy(x => x.UserId)
            .Select(g => g.First())
            .Select(x => new { userId = x.UserId, displayName = x.DisplayName, avatarUrl = x.AvatarUrl })
            .ToList();
        await Clients.Group("page-" + pageId).SendAsync("event", "page-presence", new { pageId, users });
    }
}

/// <summary>Push một sự kiện realtime tới user cụ thể — gọi từ các module.</summary>
public interface IRealtimePusher
{
    Task PushToUserAsync(Guid userId, string kind, object payload, CancellationToken ct = default);
    Task PushToGroupAsync(string group, string kind, object payload, CancellationToken ct = default);
}

public sealed class RealtimePusher(IHubContext<NotificationsHub> hub) : IRealtimePusher
{
    public Task PushToUserAsync(Guid userId, string kind, object payload, CancellationToken ct = default) =>
        hub.Clients.Group("u-" + userId).SendAsync("event", kind, payload, ct);

    public Task PushToGroupAsync(string group, string kind, object payload, CancellationToken ct = default) =>
        hub.Clients.Group(group).SendAsync("event", kind, payload, ct);
}
