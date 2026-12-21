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

/// <summary>Kiểm tra user có quyền xem một project (bảng Kanban) trước khi cho join realtime group.</summary>
public interface IBoardRealtimeAccess
{
    Task<bool> CanAccessProjectAsync(Guid userId, Guid projectId, CancellationToken ct);
}

/// <summary>Hub realtime — mỗi user join group theo id của mình để nhận thông báo trực tiếp.</summary>
[Authorize]
public sealed class NotificationsHub(IServiceProvider services, ILogger<NotificationsHub> log) : Hub
{
    private sealed record PresenceEntry(string ConnectionId, string UserId, string DisplayName, string? AvatarUrl, string PageId);
    private static readonly ConcurrentDictionary<string, PresenceEntry> PresenceByConnection = new();

    private sealed class BoardEntry(string connectionId, string userId, string displayName, string? avatarUrl, string projectId, string color)
    {
        public string ConnectionId { get; } = connectionId;
        public string UserId { get; } = userId;
        public string DisplayName { get; } = displayName;
        public string? AvatarUrl { get; } = avatarUrl;
        public string ProjectId { get; } = projectId;
        public string Color { get; } = color;
        public long LastCursorTicks;
        public long LastChatTicks;
    }
    private static readonly ConcurrentDictionary<string, BoardEntry> BoardByConnection = new();
    private static readonly string[] BoardColors = ["#AB1F24", "#2F6FDE", "#1E8E5A", "#C27A0E", "#7A3EC4", "#0F8B9C", "#C2386B", "#5B6472"];
    private const long CursorMinIntervalTicks = TimeSpan.TicksPerMillisecond * 30;

    private static string ColorFor(string userId)
    {
        var h = 17;
        foreach (var ch in userId) h = unchecked(h * 31 + ch);
        return BoardColors[(h & int.MaxValue) % BoardColors.Length];
    }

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
        if (BoardByConnection.TryRemove(Context.ConnectionId, out var board))
        {
            await Clients.Group("board-" + board.ProjectId).SendAsync("event", "board-drag", new { projectId = board.ProjectId, userId = board.UserId, itemId = (string?)null });
            await BroadcastBoardPresence(board.ProjectId);
        }
        await base.OnDisconnectedAsync(exception);
    }

    /// <summary>Presence Kanban — client báo đang xem bảng của một project; server broadcast roster cho người cùng bảng.</summary>
    public async Task<bool> JoinBoard(string projectId, string displayName, string? avatarUrl)
    {
        if (!Guid.TryParse(projectId, out var projectGuid)) return false;
        var uid = Context.User?.FindFirst("sub")?.Value ?? Context.User?.FindFirst(ClaimTypes.NameIdentifier)?.Value;
        if (!Guid.TryParse(uid, out var userGuid)) return false;
        var access = services.GetRequiredService<IBoardRealtimeAccess>();
        if (!await access.CanAccessProjectAsync(userGuid, projectGuid, Context.ConnectionAborted))
        {
            log.LogInformation("Realtime JoinBoard denied for user {UserId} project {ProjectId}", userGuid, projectGuid);
            return false;
        }
        var pid = projectGuid.ToString();
        if (BoardByConnection.TryGetValue(Context.ConnectionId, out var previous) && previous.ProjectId != pid)
            await LeaveBoard(previous.ProjectId);
        var safeName = string.IsNullOrWhiteSpace(displayName) ? "Thành viên" : displayName[..Math.Min(displayName.Length, 80)];
        var safeAvatar = avatarUrl is { Length: > 0 and <= 512 } ? avatarUrl : null;
        BoardByConnection[Context.ConnectionId] = new BoardEntry(Context.ConnectionId, userGuid.ToString(), safeName, safeAvatar, pid, ColorFor(userGuid.ToString()));
        await Groups.AddToGroupAsync(Context.ConnectionId, "board-" + pid);
        await BroadcastBoardPresence(pid);
        return true;
    }

    public async Task LeaveBoard(string projectId)
    {
        if (!Guid.TryParse(projectId, out var g)) return;
        var pid = g.ToString();
        if (!BoardByConnection.TryGetValue(Context.ConnectionId, out var entry) || entry.ProjectId != pid) return;
        BoardByConnection.TryRemove(Context.ConnectionId, out _);
        await Groups.RemoveFromGroupAsync(Context.ConnectionId, "board-" + pid);
        await Clients.Group("board-" + pid).SendAsync("event", "board-drag", new { projectId = pid, userId = entry.UserId, itemId = (string?)null });
        await BroadcastBoardPresence(pid);
    }

    /// <summary>Con trỏ chuột — x,y chuẩn hóa theo vùng nội dung bảng; không lưu, chỉ relay cho người khác.</summary>
    public async Task MoveCursor(string projectId, double x, double y)
    {
        if (!BoardByConnection.TryGetValue(Context.ConnectionId, out var entry) || !SameProject(entry, projectId)) return;
        if (!double.IsFinite(x) || !double.IsFinite(y)) return;
        var now = DateTime.UtcNow.Ticks;
        if (now - Interlocked.Read(ref entry.LastCursorTicks) < CursorMinIntervalTicks) return;
        Interlocked.Exchange(ref entry.LastCursorTicks, now);
        await Clients.OthersInGroup("board-" + entry.ProjectId).SendAsync("event", "board-cursor", new
        {
            projectId = entry.ProjectId, userId = entry.UserId, displayName = entry.DisplayName, color = entry.Color,
            x = Math.Clamp(x, -0.5, 1.5), y = Math.Clamp(y, -0.5, 100),
        });
    }

    /// <summary>Chat con trỏ (kiểu Figma) — chỉ relay, không lưu; text rỗng = xóa bong bóng.</summary>
    public async Task CursorChat(string projectId, string? text, bool commit = false)
    {
        if (!BoardByConnection.TryGetValue(Context.ConnectionId, out var entry) || !SameProject(entry, projectId)) return;
        var now = DateTime.UtcNow.Ticks;
        if (!commit && now - Interlocked.Read(ref entry.LastChatTicks) < TimeSpan.TicksPerMillisecond * 40) return;
        Interlocked.Exchange(ref entry.LastChatTicks, now);
        var clean = new string((text ?? "").Where(ch => !char.IsControl(ch)).ToArray()).Trim();
        if (clean.Length > 120) clean = clean[..120];
        await Clients.OthersInGroup("board-" + entry.ProjectId).SendAsync("event", "board-chat", new
        {
            projectId = entry.ProjectId, userId = entry.UserId, displayName = entry.DisplayName, color = entry.Color, text = clean, commit,
        });
    }

    /// <summary>Báo đang kéo một thẻ (itemId) hoặc thả (null).</summary>
    public async Task SetDragging(string projectId, string? itemId)
    {
        if (!BoardByConnection.TryGetValue(Context.ConnectionId, out var entry) || !SameProject(entry, projectId)) return;
        string? safeItem = Guid.TryParse(itemId, out var ig) ? ig.ToString() : null;
        await Clients.OthersInGroup("board-" + entry.ProjectId).SendAsync("event", "board-drag", new
        {
            projectId = entry.ProjectId, userId = entry.UserId, displayName = entry.DisplayName, color = entry.Color, itemId = safeItem,
        });
    }

    private static bool SameProject(BoardEntry entry, string projectId) =>
        Guid.TryParse(projectId, out var g) && g.ToString() == entry.ProjectId;

    private async Task BroadcastBoardPresence(string projectId)
    {
        var users = BoardByConnection.Values
            .Where(x => x.ProjectId == projectId)
            .GroupBy(x => x.UserId)
            .Select(g => g.First())
            .Select(x => new { userId = x.UserId, displayName = x.DisplayName, avatarUrl = x.AvatarUrl, color = x.Color })
            .ToList();
        await Clients.Group("board-" + projectId).SendAsync("event", "board-presence", new { projectId, users });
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

    /// <summary>Con trỏ/vùng chọn trong Wiki kiểu Google Docs — anchor/head là Yjs RelativePosition (JSON); null = rời trang soạn thảo.</summary>
    public async Task PageCursor(string pageId, string? anchor, string? head)
    {
        if (string.IsNullOrWhiteSpace(pageId) || pageId.Length > 64) return;
        if ((anchor?.Length ?? 0) > 1024 || (head?.Length ?? 0) > 1024) return;
        if (!PresenceByConnection.TryGetValue(Context.ConnectionId, out var entry) || entry.PageId != pageId) return;
        await Clients.OthersInGroup("page-" + pageId).SendAsync("event", "page-cursor", new
        {
            pageId, userId = entry.UserId, displayName = entry.DisplayName, color = ColorFor(entry.UserId), anchor, head,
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
