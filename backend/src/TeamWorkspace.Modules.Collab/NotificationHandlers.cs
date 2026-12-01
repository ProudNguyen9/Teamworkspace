using Microsoft.EntityFrameworkCore;
using TeamWorkspace.SharedKernel;

namespace TeamWorkspace.Modules.Collab;

/// <summary>Chuyển domain events thành thông báo in-app (tôn trọng preferences của từng user).</summary>
public sealed class NotificationHandlers(TwDbContext db) :
    IEventHandler<WorkItemEvent>, IEventHandler<CommentEvent>, IEventHandler<WorkspaceInviteEvent>
{
    private async Task<HashSet<Guid>> PrefsAsync(IEnumerable<Guid> userIds, Func<NotificationPreference, bool> pick, CancellationToken ct)
    {
        var ids = userIds.Distinct().ToList();
        var prefs = await db.Set<NotificationPreference>().Where(p => ids.Contains(p.UserId)).ToListAsync(ct);
        // mặc định bật nếu chưa có dòng preference
        return ids.Where(id => !prefs.Any(p => p.UserId == id) || pick(prefs.First(p => p.UserId == id))).ToHashSet();
    }

    public async Task HandleAsync(WorkItemEvent e, CancellationToken ct)
    {
        var newAssignees = e.AssigneeIds.Except(e.PreviousAssigneeIds).Where(id => id != e.ActorId).ToList();
        if (newAssignees.Count == 0) return;
        var allowed = await PrefsAsync(newAssignees, p => p.ItemAssigned, ct);
        foreach (var uid in newAssignees.Where(allowed.Contains))
            db.Add(new Notification
            {
                UserId = uid, WorkspaceId = e.WorkspaceId, Kind = "assigned", ActorId = e.ActorId,
                Title = "Bạn được giao công việc mới", Body = $"{e.ItemKey} — {e.Title}",
                Url = $"/{e.WorkspaceSlug}/projects/{e.ProjectId}/items/{e.WorkItemId}",
            });
        await db.SaveChangesAsync(ct);
    }

    public async Task HandleAsync(CommentEvent e, CancellationToken ct)
    {
        var targets = e.SubscriberIds.Where(id => id != e.ActorId).ToList();
        if (targets.Count == 0) return;
        var allowed = await PrefsAsync(targets, p => p.CommentOnSubscribed, ct);
        foreach (var uid in targets.Where(allowed.Contains))
            db.Add(new Notification
            {
                UserId = uid, WorkspaceId = e.WorkspaceId, Kind = "comment", ActorId = e.ActorId,
                Title = $"Bình luận mới trong {e.ItemKey}", Body = e.Preview,
                Url = $"/{e.WorkspaceSlug}/projects/{e.ProjectId}/items/{e.WorkItemId}",
            });
        await db.SaveChangesAsync(ct);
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
            }
        }
    }
}
