using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;
using TeamWorkspace.Modules.Workspaces;
using TeamWorkspace.SharedKernel;

namespace TeamWorkspace.Modules.Work;

public sealed record TransitionRuleRequest(Guid? FromStateId, Guid ToStateId, string? MinRole = null);
public sealed record TransitionRuleDto(Guid Id, Guid? FromStateId, string? FromStateName, Guid ToStateId, string ToStateName, string ToStateColor, string MinRole);
public sealed record ApprovalRequestRequest(Guid ApproverId, string? Note = null);
public sealed record ApprovalDecideRequest(bool Approve, string? Note = null);
public sealed record ApprovalDto(Guid Id, Guid ApproverId, string ApproverName, string? ApproverAvatar, string Status, string? Note,
    Guid RequestedById, string RequestedByName, DateTimeOffset? DecidedAt, DateTimeOffset CreatedAt);

/// <summary>Kiểm tra quyền chuyển trạng thái: quy tắc chuyển trạng thái + yêu cầu phê duyệt trước khi hoàn tất.</summary>
public static class WorkflowGuard
{
    public static readonly StateGroup[] DoneGroups = [StateGroup.Completed, StateGroup.Cancelled];

    /// <summary>Ném ApiException nếu actor không được phép chuyển item sang targetState.</summary>
    public static async Task CheckTransitionAsync(TwDbContext db, Project p, WorkItem item, Guid targetStateId,
        WorkspaceMember wsm, ProjectMember? pm, CancellationToken ct)
    {
        var rules = await db.Set<TransitionRule>().Where(r => r.ProjectId == p.Id).ToListAsync(ct);
        var match = rules.FirstOrDefault(r => r.ToStateId == targetStateId && (r.FromStateId == null || r.FromStateId == item.StateId));
        if (match is not null)
        {
            var wsAdmin = wsm.Role is WsRole.Owner or WsRole.Admin;
            var ok = match.MinRole switch
            {
                "admin" => wsAdmin,
                "lead" => wsAdmin || pm?.Role == ProjectRole.Lead,
                _ => true, // "member" — bất kỳ ai có quyền ghi
            };
            if (!ok)
            {
                var to = await db.Set<WorkflowState>().Where(s => s.Id == targetStateId).Select(s => s.Name).FirstOrDefaultAsync(ct);
                throw ApiException.Forbidden(match.MinRole switch
                {
                    "admin" => $"Chỉ quản trị viên workspace mới được chuyển sang \"{to}\".",
                    "lead" => $"Chỉ quản trị viên project mới được chuyển sang \"{to}\".",
                    _ => "Bạn không có quyền thực hiện chuyển trạng thái này.",
                });
            }
        }

        // yêu cầu phê duyệt trước khi vào nhóm trạng thái "đã xong"
        if (p.RequireApprovalToComplete)
        {
            var target = await db.Set<WorkflowState>().Where(s => s.Id == targetStateId).Select(s => new { s.Group }).FirstOrDefaultAsync(ct);
            var current = await db.Set<WorkflowState>().Where(s => s.Id == item.StateId).Select(s => new { s.Group }).FirstOrDefaultAsync(ct);
            if (target is not null && DoneGroups.Contains(target.Group) && (current is null || !DoneGroups.Contains(current.Group)))
            {
                var approved = await db.Set<ItemApproval>().AnyAsync(a => a.ItemId == item.Id && a.Status == ApprovalStatus.Approved, ct);
                if (!approved)
                    throw ApiException.BadRequest("Project yêu cầu phê duyệt trước khi hoàn tất. Hãy gửi yêu cầu phê duyệt trong trang chi tiết công việc.");
            }
        }
    }
}

public sealed partial class WorkModule
{
    public void MapGovernanceEndpoints(IEndpointRouteBuilder root)
    {
        var g = root.MapGroup("/api/v1/workspaces/{slug}/projects/{pid:guid}").WithTags("Governance").RequireAuthorization();

        // ---------- quy tắc chuyển trạng thái ----------
        g.MapGet("/transition-rules", async (string slug, Guid pid, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var (_, p, _, _) = await ProjectAccess.RequireReadAsync(db, slug, pid, me.RequiredUserId, ct);
            var rules = await db.Set<TransitionRule>().Where(r => r.ProjectId == p.Id).ToListAsync(ct);
            var stateIds = rules.SelectMany(r => new[] { r.FromStateId, (Guid?)r.ToStateId }).Where(x => x != null).Select(x => x!.Value).Distinct().ToList();
            var states = await db.Set<WorkflowState>().Where(s => stateIds.Contains(s.Id)).ToDictionaryAsync(s => s.Id, ct);
            return TypedResults.Ok(rules.Select(r =>
            {
                states.TryGetValue(r.ToStateId, out var to);
                var from = r.FromStateId is not null && states.TryGetValue(r.FromStateId.Value, out var f) ? f.Name : null;
                return new TransitionRuleDto(r.Id, r.FromStateId, from, r.ToStateId, to?.Name ?? "?", to?.Color ?? "#8a8f98", r.MinRole);
            }));
        });

        g.MapPost("/transition-rules", async (string slug, Guid pid, TransitionRuleRequest r, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var (_, p) = await ProjectAccess.RequireAdminAsync(db, slug, pid, me.RequiredUserId, ct);
            var v = new Validation();
            var role = (r.MinRole ?? "lead").Trim().ToLowerInvariant();
            if (role is not ("member" or "lead" or "admin")) v.Add("minRole", "Vai trò phải là member, lead hoặc admin.");
            if (!await db.Set<WorkflowState>().AnyAsync(s => s.Id == r.ToStateId && s.ProjectId == p.Id, ct)) v.Add("toStateId", "Trạng thái đích không tồn tại.");
            if (r.FromStateId is not null && !await db.Set<WorkflowState>().AnyAsync(s => s.Id == r.FromStateId && s.ProjectId == p.Id, ct)) v.Add("fromStateId", "Trạng thái nguồn không tồn tại.");
            if (r.FromStateId == r.ToStateId) v.Add("toStateId", "Trạng thái nguồn và đích phải khác nhau.");
            v.ThrowIfInvalid();
            if (await db.Set<TransitionRule>().AnyAsync(x => x.ProjectId == p.Id && x.ToStateId == r.ToStateId && x.FromStateId == r.FromStateId, ct))
                throw ApiException.Conflict("Quy tắc cho cặp trạng thái này đã tồn tại.");
            var rule = new TransitionRule { ProjectId = p.Id, FromStateId = r.FromStateId, ToStateId = r.ToStateId, MinRole = role };
            db.Add(rule);
            await db.SaveChangesAsync(ct);
            return TypedResults.Created("", rule.Id);
        });

        g.MapPatch("/transition-rules/{rid:guid}", async (string slug, Guid pid, Guid rid, TransitionRuleRequest r, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var (_, p) = await ProjectAccess.RequireAdminAsync(db, slug, pid, me.RequiredUserId, ct);
            var rule = await db.Set<TransitionRule>().FirstOrDefaultAsync(x => x.Id == rid && x.ProjectId == p.Id, ct) ?? throw ApiException.NotFound();
            if (r.MinRole is not null)
            {
                var role = r.MinRole.Trim().ToLowerInvariant();
                if (role is not ("member" or "lead" or "admin")) throw ApiException.BadRequest("Vai trò phải là member, lead hoặc admin.", "minRole");
                rule.MinRole = role;
            }
            if (r.FromStateId is not null) rule.FromStateId = r.FromStateId == Guid.Empty ? null : r.FromStateId;
            if (r.ToStateId != Guid.Empty) rule.ToStateId = r.ToStateId;
            await db.SaveChangesAsync(ct);
            return TypedResults.NoContent();
        });

        g.MapDelete("/transition-rules/{rid:guid}", async (string slug, Guid pid, Guid rid, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var (_, p) = await ProjectAccess.RequireAdminAsync(db, slug, pid, me.RequiredUserId, ct);
            var rule = await db.Set<TransitionRule>().FirstOrDefaultAsync(x => x.Id == rid && x.ProjectId == p.Id, ct) ?? throw ApiException.NotFound();
            rule.DeletedAt = DateTimeOffset.UtcNow;
            await db.SaveChangesAsync(ct);
            return TypedResults.NoContent();
        });

        // ---------- phê duyệt công việc ----------
        var ig = root.MapGroup("/api/v1/workspaces/{slug}/projects/{pid:guid}/items/{iid:guid}/approvals").WithTags("Approvals").RequireAuthorization();

        ig.MapGet("/", async (string slug, Guid pid, Guid iid, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            await ProjectAccess.RequireReadAsync(db, slug, pid, me.RequiredUserId, ct);
            var rows = await db.Set<ItemApproval>().Where(a => a.ItemId == iid).OrderByDescending(a => a.CreatedAt).ToListAsync(ct);
            return TypedResults.Ok(await ToApprovalDtos(rows, db, ct));
        });

        ig.MapPost("/", async (string slug, Guid pid, Guid iid, ApprovalRequestRequest r, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var uid = me.RequiredUserId;
            var (_, p, wsm, pm) = await ProjectAccess.RequireWriteAsync(db, slug, pid, uid, ct);
            if (!await db.Set<WorkItem>().AnyAsync(i => i.Id == iid && i.ProjectId == p.Id, ct)) throw ApiException.NotFound();
            // người được nhờ duyệt phải là lead project hoặc admin workspace
            var approverIsLead = await db.Set<ProjectMember>().AnyAsync(m => m.ProjectId == p.Id && m.UserId == r.ApproverId && m.Role == ProjectRole.Lead, ct);
            var approverIsWsAdmin = await db.Set<WorkspaceMember>().AnyAsync(m => m.WorkspaceId == p.WorkspaceId && m.UserId == r.ApproverId && (m.Role == WsRole.Admin || m.Role == WsRole.Owner), ct);
            if (!approverIsLead && !approverIsWsAdmin) throw ApiException.BadRequest("Người phê duyệt phải là quản trị viên project hoặc workspace.", "approverId");
            if (await db.Set<ItemApproval>().AnyAsync(a => a.ItemId == iid && a.ApproverId == r.ApproverId && a.Status == ApprovalStatus.Pending, ct))
                throw ApiException.Conflict("Đã có yêu cầu phê duyệt đang chờ tới người này.");
            var a = new ItemApproval { ItemId = iid, ApproverId = r.ApproverId, RequestedById = uid, Note = r.Note?.Trim() };
            db.Add(a);
            ActivityLog.Add(db, iid, uid, "approval_requested", "approver", null, r.ApproverId.ToString());
            await db.SaveChangesAsync(ct);
            var rows = await ToApprovalDtos([a], db, ct);
            return TypedResults.Created("", rows[0]);
        });

        ig.MapPost("/{aid:guid}/decide", async (string slug, Guid pid, Guid iid, Guid aid, ApprovalDecideRequest r, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var uid = me.RequiredUserId;
            var (_, p, wsm, _) = await ProjectAccess.RequireWriteAsync(db, slug, pid, uid, ct);
            var a = await db.Set<ItemApproval>().FirstOrDefaultAsync(x => x.Id == aid && x.ItemId == iid, ct) ?? throw ApiException.NotFound();
            var wsAdmin = wsm.Role is WsRole.Owner or WsRole.Admin;
            if (a.ApproverId != uid && !wsAdmin) throw ApiException.Forbidden("Chỉ người được nhờ duyệt (hoặc admin workspace) mới được quyết định.");
            if (a.Status != ApprovalStatus.Pending) throw ApiException.BadRequest("Yêu cầu này đã được xử lý.");
            a.Status = r.Approve ? ApprovalStatus.Approved : ApprovalStatus.Rejected;
            a.Note = r.Note?.Trim() ?? a.Note;
            a.DecidedAt = DateTimeOffset.UtcNow;
            ActivityLog.Add(db, iid, uid, r.Approve ? "approved" : "rejected", "approval", null, a.ApproverId.ToString());
            await db.SaveChangesAsync(ct);
            var rows = await ToApprovalDtos([a], db, ct);
            return TypedResults.Ok(rows[0]);
        });

        ig.MapDelete("/{aid:guid}", async (string slug, Guid pid, Guid iid, Guid aid, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var uid = me.RequiredUserId;
            await ProjectAccess.RequireWriteAsync(db, slug, pid, uid, ct);
            var a = await db.Set<ItemApproval>().FirstOrDefaultAsync(x => x.Id == aid && x.ItemId == iid, ct) ?? throw ApiException.NotFound();
            if (a.RequestedById != uid) throw ApiException.Forbidden("Chỉ người gửi yêu cầu mới được thu hồi.");
            if (a.Status != ApprovalStatus.Pending) throw ApiException.BadRequest("Yêu cầu đã được xử lý, không thể thu hồi.");
            db.Remove(a);
            ActivityLog.Add(db, iid, uid, "approval_cancelled");
            await db.SaveChangesAsync(ct);
            return TypedResults.NoContent();
        });
    }

    private static async Task<List<ApprovalDto>> ToApprovalDtos(List<ItemApproval> rows, TwDbContext db, CancellationToken ct)
    {
        var userIds = rows.SelectMany(r => new[] { r.ApproverId, r.RequestedById }).Distinct().ToList();
        var users = await db.Set<Modules.Identity.User>().Where(u => userIds.Contains(u.Id)).ToDictionaryAsync(u => u.Id, ct);
        return rows.Select(r => new ApprovalDto(r.Id, r.ApproverId,
            users.TryGetValue(r.ApproverId, out var ap) ? ap.DisplayName : "?", ap?.AvatarUrl,
            r.Status.ToString(), r.Note, r.RequestedById,
            users.TryGetValue(r.RequestedById, out var rq) ? rq.DisplayName : "?", r.DecidedAt, r.CreatedAt)).ToList();
    }
}
