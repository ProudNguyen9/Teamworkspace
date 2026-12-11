using Microsoft.EntityFrameworkCore;
using TeamWorkspace.SharedKernel;

namespace TeamWorkspace.Modules.Collab;

/// <summary>Chuyển domain events thành thông báo in-app (tôn trọng preferences của từng user) và push realtime.</summary>
public sealed class NotificationHandlers(TwDbContext db, IRealtimePusher realtime) :
    IEventHandler<WorkItemEvent>, IEventHandler<CommentEvent>, IEventHandler<WorkspaceInviteEvent>, IEventHandler<IntakeSubmittedEvent>, IEventHandler<AutomationNoticeEvent>
{
    private async Task<HashSet<Guid>> PrefsAsync(IEnumerable<Guid> userIds, Func<NotificationPreference, bool> pick, CancellationToken ct)
    {
        var ids = userIds.Distinct().ToList();
        var prefs = await db.Set<NotificationPreference>().Where(p => ids.Contains(p.UserId)).ToListAsync(ct);
        // mặc định bật nếu chưa có dòng preference
        return ids.Where(id => !prefs.Any(p => p.UserId == id) || pick(prefs.First(p => p.UserId == id))).ToHashSet();
    }

    private async Task PushAsync(IEnumerable<Guid> userIds, string kind, object payload, CancellationToken ct)
    {
        foreach (var uid in userIds.Distinct())
            await realtime.PushToUserAsync(uid, kind, payload, ct);
    }

    public async Task HandleAsync(WorkItemEvent e, CancellationToken ct)
    {
        var newAssignees = e.AssigneeIds.Except(e.PreviousAssigneeIds).Where(id => id != e.ActorId).ToList();
        if (newAssignees.Count == 0) return;
        var allowed = await PrefsAsync(newAssignees, p => p.ItemAssigned, ct);
        var notified = newAssignees.Where(allowed.Contains).ToList();
        foreach (var uid in notified)
            db.Add(new Notification
            {
                UserId = uid, WorkspaceId = e.WorkspaceId, Kind = "assigned", ActorId = e.ActorId,
                Title = "Bạn được giao công việc mới", Body = $"{e.ItemKey} — {e.Title}",
                Url = $"/{e.WorkspaceSlug}/projects/{e.ProjectId}/items/{e.WorkItemId}",
            });
        await db.SaveChangesAsync(ct);
        await PushAsync(notified, "notification", new { kind = "assigned", title = "Bạn được giao công việc mới", body = $"{e.ItemKey} — {e.Title}" }, ct);
    }

    public async Task HandleAsync(CommentEvent e, CancellationToken ct)
    {
        var url = $"/{e.WorkspaceSlug}/projects/{e.ProjectId}/items/{e.WorkItemId}";
        var notified = new List<Guid>();
        var mentioned = e.MentionedUserIds.Where(id => id != e.ActorId).Distinct().ToList();
        if (mentioned.Count > 0)
        {
            var mentionAllowed = await PrefsAsync(mentioned, p => p.Mentions, ct);
            var targets = mentioned.Where(mentionAllowed.Contains).ToList();
            foreach (var uid in targets)
                db.Add(new Notification
                {
                    UserId = uid, WorkspaceId = e.WorkspaceId, Kind = "mention", ActorId = e.ActorId,
                    Title = $"Bạn được nhắc tới trong {e.ItemKey}", Body = e.Preview, Url = url,
                });
            notified.AddRange(targets);
        }
        var targets2 = e.SubscriberIds.Where(id => id != e.ActorId && !mentioned.Contains(id)).ToList();
        if (targets2.Count > 0)
        {
            var allowed = await PrefsAsync(targets2, p => p.CommentOnSubscribed, ct);
            var ok = targets2.Where(allowed.Contains).ToList();
            foreach (var uid in ok)
                db.Add(new Notification
                {
                    UserId = uid, WorkspaceId = e.WorkspaceId, Kind = "comment", ActorId = e.ActorId,
                    Title = $"Bình luận mới trong {e.ItemKey}", Body = e.Preview, Url = url,
                });
            notified.AddRange(ok);
        }
        if (notified.Count > 0)
        {
            await db.SaveChangesAsync(ct);
            await PushAsync(notified, "notification", new { kind = "comment", title = $"Bình luận mới trong {e.ItemKey}", body = e.Preview }, ct);
        }
    }

    public async Task HandleAsync(IntakeSubmittedEvent e, CancellationToken ct)
    {
        var targets = e.ProjectLeadIds.Where(id => id != e.ActorId).Distinct().ToList();
        if (targets.Count == 0) return;
        var allowed = await PrefsAsync(targets, p => p.ItemAssigned, ct);
        var notified = targets.Where(allowed.Contains).ToList();
        foreach (var uid in notified)
            db.Add(new Notification
            {
                UserId = uid, WorkspaceId = e.WorkspaceId, Kind = "intake", ActorId = e.ActorId,
                Title = $"Yêu cầu mới gửi tới {e.ProjectKey}", Body = e.Title, Url = $"/{e.WorkspaceSlug}/intake",
            });
        await db.SaveChangesAsync(ct);
        await PushAsync(notified, "notification", new { kind = "intake", title = $"Yêu cầu mới gửi tới {e.ProjectKey}", body = e.Title }, ct);
    }

    public async Task HandleAsync(AutomationNoticeEvent e, CancellationToken ct)
    {
        if (e.RecipientIds.Count == 0) return;
        foreach (var uid in e.RecipientIds.Distinct())
            db.Add(new Notification
            {
                UserId = uid, WorkspaceId = e.WorkspaceId, Kind = "automation",
                Title = $"Tự động hóa: {e.RuleName}", Body = e.Detail,
                Url = $"/{e.WorkspaceSlug}/projects/{e.ProjectId}/items/{e.WorkItemId}",
            });
        await db.SaveChangesAsync(ct);
        await PushAsync(e.RecipientIds, "notification", new { kind = "automation", title = $"Tự động hóa: {e.RuleName}", body = e.Detail }, ct);
    }

    public async Task HandleAsync(WorkspaceInviteEvent e, CancellationToken ct)
    {
        if (e.InviteeUserId is { } uid)
        {
            var allowed = await PrefsAsync([uid], p => p.Invites, ct);
            if (allowed.Contains(uid))
            {
                db.Add(new Notification
                {
                    UserId = uid, WorkspaceId = e.WorkspaceId, Kind = "invite", ActorId = e.InvitedBy,
                    Title = $"Lời mời tham gia {e.WorkspaceName}", Body = "Bạn được mời vào một workspace mới.",
                    Url = "/invites",
                });
                await db.SaveChangesAsync(ct);
                await PushAsync([uid], "notification", new { kind = "invite", title = $"Lời mời tham gia {e.WorkspaceName}" }, ct);
            }
        }
    }
}
