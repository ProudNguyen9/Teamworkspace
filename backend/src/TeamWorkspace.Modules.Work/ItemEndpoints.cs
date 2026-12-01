using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;
using TeamWorkspace.Modules.Workspaces;
using TeamWorkspace.SharedKernel;

namespace TeamWorkspace.Modules.Work;

public sealed record ItemCreateRequest(string Title, string? DescriptionHtml, Guid? StateId, Guid? KindId, string? Priority,
    Guid? ParentId, DateOnly? StartDate, DateOnly? DueDate, int? EstimatePoints, Guid? SprintId,
    List<Guid>? AssigneeIds, List<Guid>? LabelIds, List<Guid>? ModuleIds, bool IsDraft);
public sealed record ItemUpdateRequest(string? Title, string? DescriptionHtml, Guid? StateId, Guid? KindId, string? Priority,
    Guid? ParentId, DateOnly? StartDate, DateOnly? DueDate, bool ClearStartDate, bool ClearDueDate, bool ClearEstimate,
    int? EstimatePoints, Guid? SprintId, bool ClearSprint, List<Guid>? AssigneeIds, List<Guid>? LabelIds, List<Guid>? ModuleIds, bool? IsDraft);
public sealed record ItemMoveRequest(Guid StateId, double? SortOrder);
public sealed record BulkRequest(List<Guid> Ids, string Action, string? Value);
public sealed record CommentRequest(string BodyHtml, string? BodyText, Guid? ParentId);
public sealed record ReactionRequest(string Emoji);
public sealed record ItemLinkRequest(string Title, string Url);
public sealed record RelationRequest(Guid OtherItemId, string Type);

public sealed record ItemSummary(Guid Id, int Sequence, string Key, string Title, Guid StateId, string StateName, string StateColor, string StateGroup,
    Guid? KindId, string? KindName, string Priority, Guid? ParentId, DateOnly? StartDate, DateOnly? DueDate, int? EstimatePoints,
    Guid? SprintId, double SortOrder, bool IsDraft, bool Archived, List<ItemUser> Assignees, List<LabelDto> Labels,
    int SubtaskCount, int CommentCount, DateTimeOffset UpdatedAt, DateTimeOffset CreatedAt);
public sealed record ItemDetail(Guid Id, int Sequence, string Key, string Title, string DescriptionHtml, Guid StateId, Guid? KindId,
    string Priority, Guid? ParentId, string? ParentKey, string? ParentTitle, DateOnly? StartDate, DateOnly? DueDate, int? EstimatePoints,
    Guid? SprintId, string? SprintName, bool IsDraft, bool Archived, List<ItemUser> Assignees, List<LabelDto> Labels, List<Guid> ModuleIds,
    bool Subscribed, Guid ProjectId, string ProjectKey, string ProjectName, DateTimeOffset? CompletedAt, DateTimeOffset UpdatedAt, DateTimeOffset CreatedAt);
public sealed record ItemUser(Guid Id, string DisplayName, string? AvatarUrl);
public sealed record CommentDto(Guid Id, Guid AuthorId, string AuthorName, string? AuthorAvatar, string BodyHtml, Guid? ParentId,
    DateTimeOffset? EditedAt, List<ReactionGroup> Reactions, DateTimeOffset CreatedAt);
public sealed record ReactionGroup(string Emoji, int Count, bool Mine);
public sealed record ActivityDto(Guid Id, string Action, string? Field, string? OldValue, string? NewValue, string ActorName, DateTimeOffset CreatedAt);
public sealed record PagedResult<T>(List<T> Items, int Total, int Page, int PageSize);

public sealed partial class WorkModule
{
    public void MapItemEndpoints(IEndpointRouteBuilder root)
    {
        var g = root.MapGroup("/api/v1/workspaces/{slug}/projects/{pid:guid}/items").WithTags("WorkItems").RequireAuthorization();

        // ---------- list + filter ----------
        g.MapGet("/", async (string slug, Guid pid, ICurrentUser me, TwDbContext db, CancellationToken ct,
            Guid? stateId, Guid? sprintId, Guid? moduleId, Guid? kindId, Guid? assigneeId, Guid? labelId, Guid? parentId,
            string? priority, string? stateGroup, string? q, bool? subtasksOnly, bool? includeSubtasks, bool? archived, bool? drafts,
            string? sort, int? page, int? pageSize) =>
        {
            var (_, p, _, _) = await ProjectAccess.RequireReadAsync(db, slug, pid, me.RequiredUserId, ct);
            var query = db.Set<WorkItem>().Where(i => i.ProjectId == p.Id);
            query = archived == true ? query.Where(i => i.ArchivedAt != null) : query.Where(i => i.ArchivedAt == null);
            query = query.Where(i => i.IsDraft == (drafts == true));
            if (includeSubtasks != true && parentId is null) query = query.Where(i => i.ParentId == null);
            if (subtasksOnly == true) query = query.Where(i => i.ParentId != null);
            if (stateId is not null) query = query.Where(i => i.StateId == stateId);
            if (sprintId is not null) query = query.Where(i => i.SprintId == sprintId);
            if (kindId is not null) query = query.Where(i => i.KindId == kindId);
            if (parentId is not null) query = query.Where(i => i.ParentId == parentId);
            if (Enum.TryParse<Priority>(priority, true, out var pr)) query = query.Where(i => i.Priority == pr);
            if (!string.IsNullOrWhiteSpace(q)) { var t = q.Trim().ToLower(); query = query.Where(i => i.Title.ToLower().Contains(t) || i.DescriptionText.ToLower().Contains(t)); }
            if (stateGroup is not null && Enum.TryParse<StateGroup>(stateGroup, true, out var sgr))
            {
                var stateIds = await db.Set<WorkflowState>().Where(s => s.ProjectId == p.Id && s.Group == sgr).Select(s => s.Id).ToListAsync(ct);
                query = query.Where(i => stateIds.Contains(i.StateId));
            }
            if (assigneeId is not null) { var ids = db.Set<WorkItemAssignee>().Where(a => a.UserId == assigneeId).Select(a => a.ItemId); query = query.Where(i => ids.Contains(i.Id)); }
            if (labelId is not null) { var ids = db.Set<WorkItemLabel>().Where(l => l.LabelId == labelId).Select(l => l.ItemId); query = query.Where(i => ids.Contains(i.Id)); }
            if (moduleId is not null) { var ids = db.Set<WorkItemModule>().Where(m => m.ModuleId == moduleId).Select(m => m.ItemId); query = query.Where(i => ids.Contains(i.Id)); }

            var total = await query.CountAsync(ct);
            query = sort switch
            {
                "due" => query.OrderBy(i => i.DueDate == null).ThenBy(i => i.DueDate),
                "priority" => query.OrderByDescending(i => i.Priority),
                "created" => query.OrderByDescending(i => i.CreatedAt),
                "updated" => query.OrderByDescending(i => i.UpdatedAt),
                "title" => query.OrderBy(i => i.Title),
                _ => query.OrderBy(i => i.SortOrder),
            };
            var size = pageSize is null or < 1 or > 200 ? 100 : pageSize.Value;
            var pg = page is null or < 1 ? 1 : page.Value;
            var rows = await query.Skip((pg - 1) * size).Take(size).ToListAsync(ct);
            var items = await ToSummaries(rows, p, db, ct);
            return Results.Ok(new PagedResult<ItemSummary>(items, total, pg, size));
        });

        // ---------- create ----------
        g.MapPost("/", async (string slug, Guid pid, ItemCreateRequest r, ICurrentUser me, TwDbContext db, IEventBus bus, CancellationToken ct) =>
        {
            var uid = me.RequiredUserId;
            var (_, p, _, _) = await ProjectAccess.RequireWriteAsync(db, slug, pid, uid, ct);
            new Validation().Required(r.Title, "title", "Tiêu đề", 255, 1).ThrowIfInvalid();
            if (p.ArchivedAt is not null) throw ApiException.BadRequest("Project đã lưu trữ, không thể tạo công việc mới.");

            var stateId = r.StateId;
            if (stateId is null || !await db.Set<WorkflowState>().AnyAsync(s => s.Id == stateId && s.ProjectId == p.Id, ct))
                stateId = await db.Set<WorkflowState>().Where(s => s.ProjectId == p.Id && s.IsDefault).Select(s => (Guid?)s.Id).FirstOrDefaultAsync(ct)
                    ?? await db.Set<WorkflowState>().Where(s => s.ProjectId == p.Id).OrderBy(s => s.Position).Select(s => (Guid?)s.Id).FirstOrDefaultAsync(ct)
                    ?? throw ApiException.BadRequest("Project chưa có trạng thái nào.");

            if (r.ParentId is not null && !await db.Set<WorkItem>().AnyAsync(i => i.Id == r.ParentId && i.ProjectId == p.Id, ct))
                throw ApiException.BadRequest("Công việc cha không tồn tại.");

            var minSort = await db.Set<WorkItem>().Where(i => i.ProjectId == p.Id && i.StateId == stateId).MinAsync(i => (double?)i.SortOrder, ct) ?? 65535;
            var item = new WorkItem
            {
                ProjectId = p.Id, WorkspaceId = p.WorkspaceId, Sequence = await ItemSeq.NextAsync(db, p.Id, ct),
                Title = r.Title.Trim(), DescriptionHtml = SanitizeHtml(r.DescriptionHtml ?? ""),
                DescriptionText = StripHtml(r.DescriptionHtml ?? ""), StateId = stateId.Value, KindId = r.KindId,
                Priority = Enum.TryParse<Priority>(r.Priority, true, out var pri) ? pri : Priority.None,
                ParentId = r.ParentId, StartDate = r.StartDate, DueDate = r.DueDate, EstimatePoints = r.EstimatePoints,
                SprintId = r.SprintId, SortOrder = minSort - 1024, IsDraft = r.IsDraft, CreatedBy = uid,
            };
            db.Add(item);
            db.Add(new ItemSubscriber { ItemId = item.Id, UserId = uid });
            foreach (var a in (r.AssigneeIds ?? []).Distinct()) db.Add(new WorkItemAssignee { ItemId = item.Id, UserId = a });
            foreach (var l in (r.LabelIds ?? []).Distinct()) db.Add(new WorkItemLabel { ItemId = item.Id, LabelId = l });
            foreach (var m in (r.ModuleIds ?? []).Distinct()) db.Add(new WorkItemModule { ItemId = item.Id, ModuleId = m });
            ActivityLog.Add(db, item.Id, uid, "created");
            await db.SaveChangesAsync(ct);
            await bus.PublishAsync(new WorkItemEvent(p.WorkspaceId, slug, p.Id, p.Key, item.Id, p.Key + "-" + item.Sequence, item.Title, "created", uid, (r.AssigneeIds ?? []).Distinct().ToList(), [], ["created"], [uid], null), ct);
            return Results.Created("", await ToDetail(item, uid, db, ct));
        });

        // ---------- detail/update/delete ----------
        g.MapGet("/{iid:guid}", async (string slug, Guid pid, Guid iid, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var (_, p, _, _) = await ProjectAccess.RequireReadAsync(db, slug, pid, me.RequiredUserId, ct);
            var item = await db.Set<WorkItem>().FirstOrDefaultAsync(i => i.Id == iid && i.ProjectId == p.Id, ct) ?? throw ApiException.NotFound();
            return Results.Ok(await ToDetail(item, me.RequiredUserId, db, ct));
        });

        g.MapPatch("/{iid:guid}", async (string slug, Guid pid, Guid iid, ItemUpdateRequest r, ICurrentUser me, TwDbContext db, IEventBus bus, CancellationToken ct) =>
        {
            var uid = me.RequiredUserId;
            var (_, p, _, _) = await ProjectAccess.RequireWriteAsync(db, slug, pid, uid, ct);
            var item = await db.Set<WorkItem>().FirstOrDefaultAsync(i => i.Id == iid && i.ProjectId == p.Id, ct) ?? throw ApiException.NotFound();
            void Log(string field, object? oldV, object? newV) => ActivityLog.Add(db, item.Id, uid, "updated", field, oldV?.ToString(), newV?.ToString());

            if (r.Title is not null && r.Title.Trim() != item.Title) { new Validation().Required(r.Title, "title", "Tiêu đề", 255, 1).ThrowIfInvalid(); Log("title", item.Title, r.Title.Trim()); item.Title = r.Title.Trim(); }
            if (r.DescriptionHtml is not null && r.DescriptionHtml != item.DescriptionHtml)
            {
                db.Add(new DescriptionVersion { ItemId = item.Id, Html = item.DescriptionHtml, Text = item.DescriptionText, SavedBy = uid });
                item.DescriptionHtml = SanitizeHtml(r.DescriptionHtml);
                item.DescriptionText = StripHtml(r.DescriptionHtml);
                Log("description", null, null);
            }
            if (r.StateId is not null && r.StateId != item.StateId)
            {
                if (!await db.Set<WorkflowState>().AnyAsync(s => s.Id == r.StateId && s.ProjectId == p.Id, ct)) throw ApiException.BadRequest("Trạng thái không hợp lệ.", "stateId");
                Log("state", item.StateId, r.StateId);
                item.StateId = r.StateId.Value;
            }
            if (r.KindId is not null && r.KindId != item.KindId) { Log("kind", item.KindId, r.KindId); item.KindId = r.KindId == Guid.Empty ? null : r.KindId; }
            if (r.Priority is not null && Enum.TryParse<Priority>(r.Priority, true, out var pri) && pri != item.Priority) { Log("priority", item.Priority, pri); item.Priority = pri; }
            if (r.ParentId is not null && r.ParentId != item.ParentId)
            {
                if (r.ParentId == item.Id) throw ApiException.BadRequest("Không thể đặt chính nó làm công việc cha.");
                if (r.ParentId != Guid.Empty && !await db.Set<WorkItem>().AnyAsync(i => i.Id == r.ParentId && i.ProjectId == p.Id, ct)) throw ApiException.BadRequest("Công việc cha không tồn tại.");
                Log("parent", item.ParentId, r.ParentId);
                item.ParentId = r.ParentId == Guid.Empty ? null : r.ParentId;
            }
            if (r.StartDate is not null) { Log("startDate", item.StartDate, r.StartDate); item.StartDate = r.StartDate; }
            if (r.ClearStartDate) { item.StartDate = null; Log("startDate", "set", null); }
            if (r.DueDate is not null) { Log("dueDate", item.DueDate, r.DueDate); item.DueDate = r.DueDate; }
            if (r.ClearDueDate) { item.DueDate = null; Log("dueDate", "set", null); }
            if (r.EstimatePoints is not null) { Log("estimate", item.EstimatePoints, r.EstimatePoints); item.EstimatePoints = r.EstimatePoints; }
            if (r.ClearEstimate) { item.EstimatePoints = null; Log("estimate", "set", null); }
            if (r.SprintId is not null) { Log("sprint", item.SprintId, r.SprintId); item.SprintId = r.SprintId == Guid.Empty ? null : r.SprintId; }
            if (r.ClearSprint) { item.SprintId = null; Log("sprint", "set", null); }
            if (r.IsDraft is not null && item.IsDraft != r.IsDraft) { item.IsDraft = r.IsDraft.Value; Log("draft", !r.IsDraft, r.IsDraft); }

            List<Guid>? prevAssignees = null;
            if (r.AssigneeIds is not null)
            {
                var cur = await db.Set<WorkItemAssignee>().Where(a => a.ItemId == item.Id).ToListAsync(ct);
                prevAssignees = cur.Select(c => c.UserId).ToList();
                db.RemoveRange(cur);
                foreach (var a in r.AssigneeIds.Distinct()) db.Add(new WorkItemAssignee { ItemId = item.Id, UserId = a });
                Log("assignees", string.Join(",", cur.Select(c => c.UserId)), string.Join(",", r.AssigneeIds));
            }
            if (r.LabelIds is not null)
            {
                db.RemoveRange(await db.Set<WorkItemLabel>().Where(l => l.ItemId == item.Id).ToListAsync(ct));
                foreach (var l in r.LabelIds.Distinct()) db.Add(new WorkItemLabel { ItemId = item.Id, LabelId = l });
                Log("labels", null, null);
            }
            if (r.ModuleIds is not null)
            {
                db.RemoveRange(await db.Set<WorkItemModule>().Where(m => m.ItemId == item.Id).ToListAsync(ct));
                foreach (var m in r.ModuleIds.Distinct()) db.Add(new WorkItemModule { ItemId = item.Id, ModuleId = m });
                Log("modules", null, null);
            }

            // completed timestamp
            var doneGroups = new[] { StateGroup.Completed, StateGroup.Cancelled };
            var grp = await db.Set<WorkflowState>().Where(s => s.Id == item.StateId).Select(s => s.Group).FirstOrDefaultAsync(ct);
            item.CompletedAt = doneGroups.Contains(grp) ? item.CompletedAt ?? DateTimeOffset.UtcNow : null;

            await db.SaveChangesAsync(ct);
            var subs = await db.Set<ItemSubscriber>().Where(s => s.ItemId == item.Id).Select(s => s.UserId).ToListAsync(ct);
            await bus.PublishAsync(new WorkItemEvent(p.WorkspaceId, slug, p.Id, p.Key, item.Id, p.Key + "-" + item.Sequence, item.Title, "updated", uid, (r.AssigneeIds ?? prevAssignees ?? []).Distinct().ToList(), prevAssignees ?? [], [], subs, null), ct);
            return Results.Ok(await ToDetail(item, uid, db, ct));
        });

        g.MapDelete("/{iid:guid}", async (string slug, Guid pid, Guid iid, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var (_, p, _, _) = await ProjectAccess.RequireWriteAsync(db, slug, pid, me.RequiredUserId, ct);
            var item = await db.Set<WorkItem>().FirstOrDefaultAsync(i => i.Id == iid && i.ProjectId == p.Id, ct) ?? throw ApiException.NotFound();
            item.DeletedAt = DateTimeOffset.UtcNow;
            var children = await db.Set<WorkItem>().Where(i => i.ParentId == item.Id).ToListAsync(ct);
            foreach (var c in children) c.ParentId = null;
            await db.SaveChangesAsync(ct);
            return Results.NoContent();
        });

        g.MapPost("/{iid:guid}/archive", async (string slug, Guid pid, Guid iid, bool? restore, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var (_, p, _, _) = await ProjectAccess.RequireWriteAsync(db, slug, pid, me.RequiredUserId, ct);
            var item = await db.Set<WorkItem>().FirstOrDefaultAsync(i => i.Id == iid && i.ProjectId == p.Id, ct) ?? throw ApiException.NotFound();
            item.ArchivedAt = restore == true ? null : DateTimeOffset.UtcNow;
            ActivityLog.Add(db, item.Id, me.RequiredUserId, restore == true ? "restored" : "archived");
            await db.SaveChangesAsync(ct);
            return Results.Ok(new { archived = item.ArchivedAt is not null });
        });

        // kanban move
        g.MapPost("/{iid:guid}/move", async (string slug, Guid pid, Guid iid, ItemMoveRequest r, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var (_, p, _, _) = await ProjectAccess.RequireWriteAsync(db, slug, pid, me.RequiredUserId, ct);
            var item = await db.Set<WorkItem>().FirstOrDefaultAsync(i => i.Id == iid && i.ProjectId == p.Id, ct) ?? throw ApiException.NotFound();
            if (!await db.Set<WorkflowState>().AnyAsync(s => s.Id == r.StateId && s.ProjectId == p.Id, ct)) throw ApiException.BadRequest("Trạng thái không hợp lệ.");
            if (item.StateId != r.StateId)
            {
                ActivityLog.Add(db, item.Id, me.RequiredUserId, "updated", "state", item.StateId.ToString(), r.StateId.ToString());
                item.StateId = r.StateId;
                var doneGroups = new[] { StateGroup.Completed, StateGroup.Cancelled };
                var grp = await db.Set<WorkflowState>().Where(s => s.Id == item.StateId).Select(s => s.Group).FirstOrDefaultAsync(ct);
                item.CompletedAt = doneGroups.Contains(grp) ? item.CompletedAt ?? DateTimeOffset.UtcNow : null;
            }
            if (r.SortOrder is not null) item.SortOrder = r.SortOrder.Value;
            await db.SaveChangesAsync(ct);
            return Results.Ok(new { item.Id, item.StateId, item.SortOrder });
        });

        // bulk ops
        g.MapPost("/bulk", async (string slug, Guid pid, BulkRequest r, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var uid = me.RequiredUserId;
            var (_, p, _, _) = await ProjectAccess.RequireWriteAsync(db, slug, pid, uid, ct);
            if (r.Ids.Count == 0 || r.Ids.Count > 200) throw ApiException.BadRequest("Chọn từ 1 đến 200 công việc.");
            var items = await db.Set<WorkItem>().Where(i => i.ProjectId == p.Id && r.Ids.Contains(i.Id)).ToListAsync(ct);
            var count = 0;
            foreach (var item in items)
            {
                count++;
                switch (r.Action)
                {
                    case "state":
                        if (Guid.TryParse(r.Value, out var st) && await db.Set<WorkflowState>().AnyAsync(s => s.Id == st && s.ProjectId == p.Id, ct))
                        { item.StateId = st; ActivityLog.Add(db, item.Id, uid, "updated", "state", null, r.Value); }
                        break;
                    case "priority":
                        if (Enum.TryParse<Priority>(r.Value, true, out var pri)) { item.Priority = pri; ActivityLog.Add(db, item.Id, uid, "updated", "priority", null, r.Value); }
                        break;
                    case "archive": item.ArchivedAt = DateTimeOffset.UtcNow; ActivityLog.Add(db, item.Id, uid, "archived"); break;
                    case "restore": item.ArchivedAt = null; ActivityLog.Add(db, item.Id, uid, "restored"); break;
                    case "delete": item.DeletedAt = DateTimeOffset.UtcNow; break;
                    case "assign":
                        if (Guid.TryParse(r.Value, out var au) && !await db.Set<WorkItemAssignee>().AnyAsync(a => a.ItemId == item.Id && a.UserId == au, ct))
                            db.Add(new WorkItemAssignee { ItemId = item.Id, UserId = au });
                        break;
                    default: throw ApiException.BadRequest("Hành động không hợp lệ.");
                }
            }
            await db.SaveChangesAsync(ct);
            return Results.Ok(new { affected = count });
        });

        // ---------- comments ----------
        var cg = root.MapGroup("/api/v1/workspaces/{slug}/projects/{pid:guid}/items/{iid:guid}").WithTags("WorkItems").RequireAuthorization();

        cg.MapGet("/comments", async (string slug, Guid pid, Guid iid, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            await ProjectAccess.RequireReadAsync(db, slug, pid, me.RequiredUserId, ct);
            var rows = await db.Set<Comment>().Where(c => c.ItemId == iid).OrderBy(c => c.CreatedAt).ToListAsync(ct);
            var result = new List<CommentDto>();
            foreach (var c in rows) result.Add(await ToCommentDto(c, me.RequiredUserId, db, ct));
            return Results.Ok(result);
        });

        cg.MapPost("/comments", async (string slug, Guid pid, Guid iid, CommentRequest r, ICurrentUser me, TwDbContext db, IEventBus bus, CancellationToken ct) =>
        {
            var uid = me.RequiredUserId;
            await ProjectAccess.RequireWriteAsync(db, slug, pid, uid, ct);
            if (!await db.Set<WorkItem>().AnyAsync(i => i.Id == iid && i.ProjectId == pid, ct)) throw ApiException.NotFound();
            new Validation().Required(r.BodyHtml, "bodyHtml", "Nội dung bình luận", 20000, 1).ThrowIfInvalid();
            var c = new Comment { ItemId = iid, AuthorId = uid, BodyHtml = SanitizeHtml(r.BodyHtml), BodyText = StripHtml(r.BodyHtml), ParentId = r.ParentId };
            db.Add(c);
            ActivityLog.Add(db, iid, uid, "commented");
            if (!await db.Set<ItemSubscriber>().AnyAsync(s => s.ItemId == iid && s.UserId == uid, ct))
                db.Add(new ItemSubscriber { ItemId = iid, UserId = uid });
            await db.SaveChangesAsync(ct);
            var proj = await db.Set<Project>().FirstAsync(x => x.Id == pid, ct);
            var wi = await db.Set<WorkItem>().FirstAsync(x => x.Id == iid, ct);
            var subIds = await db.Set<ItemSubscriber>().Where(s => s.ItemId == iid).Select(s => s.UserId).ToListAsync(ct);
            await bus.PublishAsync(new CommentEvent(proj.WorkspaceId, slug, pid, proj.Key, iid, proj.Key + "-" + wi.Sequence, wi.Title, c.Id, uid, c.BodyText.Length > 120 ? c.BodyText[..120] : c.BodyText, [], subIds), ct);
            return Results.Created("", await ToCommentDto(c, uid, db, ct));
        });

        cg.MapPatch("/comments/{cid:guid}", async (string slug, Guid pid, Guid iid, Guid cid, CommentRequest r, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var uid = me.RequiredUserId;
            await ProjectAccess.RequireWriteAsync(db, slug, pid, uid, ct);
            var c = await db.Set<Comment>().FirstOrDefaultAsync(x => x.Id == cid && x.ItemId == iid, ct) ?? throw ApiException.NotFound();
            if (c.AuthorId != uid) throw ApiException.Forbidden("Chỉ tác giả mới được sửa bình luận.");
            c.BodyHtml = SanitizeHtml(r.BodyHtml); c.BodyText = StripHtml(r.BodyHtml); c.EditedAt = DateTimeOffset.UtcNow;
            await db.SaveChangesAsync(ct);
            return Results.Ok(await ToCommentDto(c, uid, db, ct));
        });

        cg.MapDelete("/comments/{cid:guid}", async (string slug, Guid pid, Guid iid, Guid cid, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var uid = me.RequiredUserId;
            var (_, p, _, _) = await ProjectAccess.RequireWriteAsync(db, slug, pid, uid, ct);
            var c = await db.Set<Comment>().FirstOrDefaultAsync(x => x.Id == cid && x.ItemId == iid, ct) ?? throw ApiException.NotFound();
            if (c.AuthorId != uid) throw ApiException.Forbidden("Chỉ tác giả mới được xóa bình luận.");
            c.DeletedAt = DateTimeOffset.UtcNow;
            await db.SaveChangesAsync(ct);
            return Results.NoContent();
        });

        // ---------- reactions ----------
        cg.MapPost("/reactions", async (string slug, Guid pid, Guid iid, ReactionRequest r, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var uid = me.RequiredUserId;
            await ProjectAccess.RequireWriteAsync(db, slug, pid, uid, ct);
            if (string.IsNullOrWhiteSpace(r.Emoji) || r.Emoji.Length > 8) throw ApiException.BadRequest("Emoji không hợp lệ.");
            var existing = await db.Set<Reaction>().FirstOrDefaultAsync(x => x.TargetType == "item" && x.TargetId == iid && x.UserId == uid && x.Emoji == r.Emoji, ct);
            if (existing is not null) db.Remove(existing);
            else db.Add(new Reaction { TargetType = "item", TargetId = iid, UserId = uid, Emoji = r.Emoji });
            await db.SaveChangesAsync(ct);
            return Results.NoContent();
        });

        cg.MapPost("/comments/{cid:guid}/reactions", async (string slug, Guid pid, Guid iid, Guid cid, ReactionRequest r, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var uid = me.RequiredUserId;
            await ProjectAccess.RequireWriteAsync(db, slug, pid, uid, ct);
            var existing = await db.Set<Reaction>().FirstOrDefaultAsync(x => x.TargetType == "comment" && x.TargetId == cid && x.UserId == uid && x.Emoji == r.Emoji, ct);
            if (existing is not null) db.Remove(existing);
            else db.Add(new Reaction { TargetType = "comment", TargetId = cid, UserId = uid, Emoji = r.Emoji });
            await db.SaveChangesAsync(ct);
            return Results.NoContent();
        });

        // ---------- links ----------
        cg.MapGet("/links", async (string slug, Guid pid, Guid iid, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            await ProjectAccess.RequireReadAsync(db, slug, pid, me.RequiredUserId, ct);
            return Results.Ok(await db.Set<ItemLink>().Where(l => l.ItemId == iid).Select(l => new { l.Id, l.Title, l.Url, l.CreatedAt }).ToListAsync(ct));
        });

        cg.MapPost("/links", async (string slug, Guid pid, Guid iid, ItemLinkRequest r, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            await ProjectAccess.RequireWriteAsync(db, slug, pid, me.RequiredUserId, ct);
            var v = new Validation().Required(r.Title, "title", "Tiêu đề", 120, 1).Url(r.Url);
            v.ThrowIfInvalid();
            var l = new ItemLink { ItemId = iid, Title = r.Title.Trim(), Url = r.Url.Trim() };
            db.Add(l);
            await db.SaveChangesAsync(ct);
            return Results.Created("", new { l.Id, l.Title, l.Url });
        });

        cg.MapDelete("/links/{lid:guid}", async (string slug, Guid pid, Guid iid, Guid lid, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            await ProjectAccess.RequireWriteAsync(db, slug, pid, me.RequiredUserId, ct);
            var l = await db.Set<ItemLink>().FirstOrDefaultAsync(x => x.Id == lid && x.ItemId == iid, ct) ?? throw ApiException.NotFound();
            l.DeletedAt = DateTimeOffset.UtcNow;
            await db.SaveChangesAsync(ct);
            return Results.NoContent();
        });

        // ---------- relations ----------
        cg.MapGet("/relations", async (string slug, Guid pid, Guid iid, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            await ProjectAccess.RequireReadAsync(db, slug, pid, me.RequiredUserId, ct);
            var rows = await db.Set<ItemRelation>().Where(r => r.ItemId == iid || r.OtherItemId == iid).ToListAsync(ct);
            var itemIds = rows.SelectMany(r => new[] { r.ItemId, r.OtherItemId }).Distinct().ToList();
            var items = await db.Set<WorkItem>().Where(i => itemIds.Contains(i.Id)).Select(i => new { i.Id, i.Title, i.Sequence }).ToListAsync(ct);
            return Results.Ok(rows.Select(r =>
            {
                var otherId = r.ItemId == iid ? r.OtherItemId : r.ItemId;
                var other = items.FirstOrDefault(x => x.Id == otherId);
                var type = r.ItemId == iid ? r.Type.ToString() : Inverse(r.Type).ToString();
                return new { r.Id, type, otherId, otherTitle = other?.Title, otherSequence = other?.Sequence };
            }));
        });

        cg.MapPost("/relations", async (string slug, Guid pid, Guid iid, RelationRequest r, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            await ProjectAccess.RequireWriteAsync(db, slug, pid, me.RequiredUserId, ct);
            if (r.OtherItemId == iid) throw ApiException.BadRequest("Không thể liên kết với chính nó.");
            if (!await db.Set<WorkItem>().AnyAsync(i => i.Id == r.OtherItemId && i.ProjectId == pid, ct)) throw ApiException.BadRequest("Công việc liên kết không tồn tại.");
            if (!Enum.TryParse<RelationType>(r.Type, true, out var type)) type = RelationType.Relates;
            if (await db.Set<ItemRelation>().AnyAsync(x => x.ItemId == iid && x.OtherItemId == r.OtherItemId && x.Type == type, ct))
                throw ApiException.Conflict("Liên kết đã tồn tại.");
            db.Add(new ItemRelation { ItemId = iid, OtherItemId = r.OtherItemId, Type = type });
            await db.SaveChangesAsync(ct);
            return Results.NoContent();
        });

        cg.MapDelete("/relations/{rid:guid}", async (string slug, Guid pid, Guid iid, Guid rid, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            await ProjectAccess.RequireWriteAsync(db, slug, pid, me.RequiredUserId, ct);
            var r = await db.Set<ItemRelation>().FirstOrDefaultAsync(x => x.Id == rid, ct) ?? throw ApiException.NotFound();
            db.Remove(r);
            await db.SaveChangesAsync(ct);
            return Results.NoContent();
        });

        // ---------- subscribe ----------
        cg.MapPost("/subscribe", async (string slug, Guid pid, Guid iid, bool? unsub, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var uid = me.RequiredUserId;
            await ProjectAccess.RequireReadAsync(db, slug, pid, uid, ct);
            var s = await db.Set<ItemSubscriber>().FirstOrDefaultAsync(x => x.ItemId == iid && x.UserId == uid, ct);
            if (unsub == true) { if (s is not null) db.Remove(s); }
            else if (s is null) db.Add(new ItemSubscriber { ItemId = iid, UserId = uid });
            await db.SaveChangesAsync(ct);
            return Results.Ok(new { subscribed = unsub != true });
        });

        // ---------- activity + versions ----------
        cg.MapGet("/activity", async (string slug, Guid pid, Guid iid, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            await ProjectAccess.RequireReadAsync(db, slug, pid, me.RequiredUserId, ct);
            var rows = await db.Set<ItemActivity>().Where(a => a.ItemId == iid).OrderByDescending(a => a.CreatedAt).Take(100).ToListAsync(ct);
            var userIds = rows.Where(a => a.ActorId != null).Select(a => a.ActorId!.Value).Distinct().ToList();
            var users = await db.Set<Modules.Identity.User>().Where(u => userIds.Contains(u.Id)).ToDictionaryAsync(u => u.Id, u => u.DisplayName, ct);
            return Results.Ok(rows.Select(a => new ActivityDto(a.Id, a.Action, a.Field, a.OldValue, a.NewValue,
                a.ActorId is not null && users.TryGetValue(a.ActorId.Value, out var n) ? n : "Hệ thống", a.CreatedAt)));
        });

        cg.MapGet("/description-versions", async (string slug, Guid pid, Guid iid, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            await ProjectAccess.RequireReadAsync(db, slug, pid, me.RequiredUserId, ct);
            var rows = await db.Set<DescriptionVersion>().Where(v => v.ItemId == iid).OrderByDescending(v => v.CreatedAt).Take(20)
                .Select(v => new { v.Id, v.Html, v.Text, v.SavedBy, v.CreatedAt }).ToListAsync(ct);
            return Results.Ok(rows);
        });

        // ---------- search (command palette) ----------
        var sg = root.MapGroup("/api/v1/workspaces/{slug}").WithTags("Search").RequireAuthorization();
        sg.MapGet("/search", async (string slug, string q, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var uid = me.RequiredUserId;
            var (ws, _) = await WsAccess.RequireAsync(db, slug, uid, WsRole.Guest, ct);
            if (string.IsNullOrWhiteSpace(q) || q.Trim().Length < 2) return Results.Ok(new { items = Array.Empty<object>(), projects = Array.Empty<object>() });
            var t = q.Trim().ToLower();
            var items = await db.Set<WorkItem>().Where(i => i.WorkspaceId == ws.Id && i.ArchivedAt == null && (i.Title.ToLower().Contains(t) || i.DescriptionText.ToLower().Contains(t)))
                .OrderByDescending(i => i.UpdatedAt).Take(10)
                .Join(db.Set<Project>(), i => i.ProjectId, p => p.Id, (i, p) => new { i.Id, i.Title, i.Sequence, key = p.Key + "-" + i.Sequence, projectId = p.Id, projectName = p.Name })
                .ToListAsync(ct);
            var projects = await db.Set<Project>().Where(p => p.WorkspaceId == ws.Id && p.Name.ToLower().Contains(t)).Take(5)
                .Select(p => new { p.Id, p.Name, p.Key, p.Icon, p.Color }).ToListAsync(ct);
            return Results.Ok(new { items, projects });
        });

        // ---------- analytics ----------
        sg.MapGet("/projects/{pid:guid}/analytics", async (string slug, Guid pid, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var (_, p, _, _) = await ProjectAccess.RequireReadAsync(db, slug, pid, me.RequiredUserId, ct);
            var items = await db.Set<WorkItem>().Where(i => i.ProjectId == p.Id && i.ArchivedAt == null && !i.IsDraft).Select(i => new { i.StateId, i.Priority, i.CreatedAt, i.CompletedAt, i.DueDate }).ToListAsync(ct);
            var states = await db.Set<WorkflowState>().Where(s => s.ProjectId == p.Id).ToListAsync(ct);
            var byState = states.Select(s => new { s.Id, s.Name, s.Color, group = s.Group.ToString(), count = items.Count(i => i.StateId == s.Id) }).OrderByDescending(x => x.count);
            var byPriority = Enum.GetValues<Priority>().Select(pr => new { priority = pr.ToString(), count = items.Count(i => i.Priority == pr) });
            var done = items.Count(i => states.FirstOrDefault(s => s.Id == i.StateId) is { } st && st.Group is StateGroup.Completed or StateGroup.Cancelled);
            var overdue = items.Count(i => i.DueDate < DateOnly.FromDateTime(DateTime.UtcNow) && i.CompletedAt == null);
            return Results.Ok(new
            {
                total = items.Count, done, inProgress = items.Count - done, overdue,
                completionRate = items.Count == 0 ? 0 : Math.Round(done * 100.0 / items.Count, 1),
                byState, byPriority,
            });
        });

        sg.MapGet("/analytics", async (string slug, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var uid = me.RequiredUserId;
            var (ws, _) = await WsAccess.RequireAsync(db, slug, uid, WsRole.Guest, ct);
            var projects = await db.Set<Project>().Where(p => p.WorkspaceId == ws.Id && p.ArchivedAt == null).Select(p => new { p.Id, p.Name, p.Key, p.Color, p.Icon }).ToListAsync(ct);
            var items = await db.Set<WorkItem>().Where(i => i.WorkspaceId == ws.Id && i.ArchivedAt == null && !i.IsDraft)
                .Select(i => new { i.ProjectId, i.StateId, i.CompletedAt, i.CreatedAt, i.DueDate }).ToListAsync(ct);
            var states = await db.Set<WorkflowState>().Where(s => s.WorkspaceId == ws.Id).Select(s => new { s.Id, s.Group }).ToListAsync(ct);
            var doneIds = states.Where(s => s.Group is StateGroup.Completed or StateGroup.Cancelled).Select(s => s.Id).ToHashSet();
            var perProject = projects.Select(p =>
            {
                var pi = items.Where(i => i.ProjectId == p.Id).ToList();
                var done = pi.Count(i => doneIds.Contains(i.StateId));
                return new { p.Id, p.Name, p.Key, p.Color, p.Icon, total = pi.Count, done, rate = pi.Count == 0 ? 0 : Math.Round(done * 100.0 / pi.Count, 1) };
            });
            var members = await db.Set<WorkspaceMember>().CountAsync(m => m.WorkspaceId == ws.Id, ct);
            return Results.Ok(new
            {
                totalProjects = projects.Count, totalItems = items.Count, doneItems = items.Count(i => doneIds.Contains(i.StateId)),
                overdueItems = items.Count(i => i.DueDate < DateOnly.FromDateTime(DateTime.UtcNow) && i.CompletedAt == null && !doneIds.Contains(i.StateId)),
                members, perProject,
            });
        });
    }

    private static RelationType Inverse(RelationType t) => t switch
    {
        RelationType.Blocking => RelationType.BlockedBy,
        RelationType.BlockedBy => RelationType.Blocking,
        _ => t,
    };

    private static string SanitizeHtml(string html)
    {
        // chặn script/iframe/event handler — rich text cơ bản vẫn giữ nguyên
        if (string.IsNullOrEmpty(html)) return "";
        var s = System.Text.RegularExpressions.Regex.Replace(html, "<\\s*(script|iframe|object|embed|form)[^>]*>.*?<\\s*/\\s*\\1\\s*>", "", System.Text.RegularExpressions.RegexOptions.IgnoreCase | System.Text.RegularExpressions.RegexOptions.Singleline);
        s = System.Text.RegularExpressions.Regex.Replace(s, "<\\s*(script|iframe|object|embed|form)[^>]*/?>", "", System.Text.RegularExpressions.RegexOptions.IgnoreCase);
        s = System.Text.RegularExpressions.Regex.Replace(s, "\\son\\w+\\s*=\\s*(\"[^\"]*\"|'[^']*'|[^\\s>]+)", "", System.Text.RegularExpressions.RegexOptions.IgnoreCase);
        s = System.Text.RegularExpressions.Regex.Replace(s, "javascript\\s*:", "", System.Text.RegularExpressions.RegexOptions.IgnoreCase);
        return s;
    }

    private static string StripHtml(string html) => string.IsNullOrEmpty(html) ? "" :
        System.Text.RegularExpressions.Regex.Replace(html, "<[^>]+>", " ").Replace("&nbsp;", " ").Trim();

    private static async Task<List<ItemSummary>> ToSummaries(List<WorkItem> rows, Project p, TwDbContext db, CancellationToken ct)
    {
        if (rows.Count == 0) return [];
        var ids = rows.Select(r => r.Id).ToList();
        var stateIds = rows.Select(r => r.StateId).Distinct().ToList();
        var states = await db.Set<WorkflowState>().Where(s => stateIds.Contains(s.Id)).ToDictionaryAsync(s => s.Id, ct);
        var kinds = await db.Set<ItemKind>().Where(k => k.ProjectId == p.Id).ToDictionaryAsync(k => k.Id, ct);
        var assignees = await db.Set<WorkItemAssignee>().Where(a => ids.Contains(a.ItemId)).ToListAsync(ct);
        var userIds = assignees.Select(a => a.UserId).Distinct().ToList();
        var users = await db.Set<Modules.Identity.User>().Where(u => userIds.Contains(u.Id)).ToDictionaryAsync(u => u.Id, ct);
        var labels = await db.Set<WorkItemLabel>().Where(l => ids.Contains(l.ItemId)).ToListAsync(ct);
        var labelDefs = await db.Set<Label>().Where(l => l.ProjectId == p.Id).ToDictionaryAsync(l => l.Id, ct);
        var subCounts = await db.Set<WorkItem>().Where(i => i.ParentId != null && ids.Contains(i.ParentId.Value)).GroupBy(i => i.ParentId!.Value).Select(g => new { g.Key, Count = g.Count() }).ToListAsync(ct);
        var commentCounts = await db.Set<Comment>().Where(c => ids.Contains(c.ItemId)).GroupBy(c => c.ItemId).Select(g => new { g.Key, Count = g.Count() }).ToListAsync(ct);

        return rows.Select(i =>
        {
            states.TryGetValue(i.StateId, out var st);
            return new ItemSummary(i.Id, i.Sequence, p.Key + "-" + i.Sequence, i.Title, i.StateId, st?.Name ?? "?", st?.Color ?? "#8a8f98",
                st?.Group.ToString() ?? "Unstarted", i.KindId, i.KindId is not null && kinds.TryGetValue(i.KindId.Value, out var k) ? k.Name : null,
                i.Priority.ToString(), i.ParentId, i.StartDate, i.DueDate, i.EstimatePoints, i.SprintId, i.SortOrder, i.IsDraft,
                i.ArchivedAt is not null,
                assignees.Where(a => a.ItemId == i.Id && users.ContainsKey(a.UserId)).Select(a => new ItemUser(a.UserId, users[a.UserId].DisplayName, users[a.UserId].AvatarUrl)).ToList(),
                labels.Where(l => l.ItemId == i.Id && labelDefs.ContainsKey(l.LabelId)).Select(l => new LabelDto(l.LabelId, labelDefs[l.LabelId].Name, labelDefs[l.LabelId].Color)).ToList(),
                subCounts.FirstOrDefault(x => x.Key == i.Id)?.Count ?? 0,
                commentCounts.FirstOrDefault(x => x.Key == i.Id)?.Count ?? 0,
                i.UpdatedAt, i.CreatedAt);
        }).ToList();
    }

    private static async Task<ItemDetail> ToDetail(WorkItem i, Guid uid, TwDbContext db, CancellationToken ct)
    {
        var p = await db.Set<Project>().FirstAsync(x => x.Id == i.ProjectId, ct);
        var assignees = await db.Set<WorkItemAssignee>().Where(a => a.ItemId == i.Id).ToListAsync(ct);
        var users = await db.Set<Modules.Identity.User>().Where(u => assignees.Select(a => a.UserId).Contains(u.Id)).ToListAsync(ct);
        var labelIds = await db.Set<WorkItemLabel>().Where(l => l.ItemId == i.Id).Select(l => l.LabelId).ToListAsync(ct);
        var labels = await db.Set<Label>().Where(l => labelIds.Contains(l.Id)).Select(l => new LabelDto(l.Id, l.Name, l.Color)).ToListAsync(ct);
        var moduleIds = await db.Set<WorkItemModule>().Where(m => m.ItemId == i.Id).Select(m => m.ModuleId).ToListAsync(ct);
        var parent = i.ParentId is null ? null : await db.Set<WorkItem>().FirstOrDefaultAsync(x => x.Id == i.ParentId, ct);
        var sprint = i.SprintId is null ? null : await db.Set<Sprint>().FirstOrDefaultAsync(x => x.Id == i.SprintId, ct);
        var subscribed = await db.Set<ItemSubscriber>().AnyAsync(s => s.ItemId == i.Id && s.UserId == uid, ct);
        return new ItemDetail(i.Id, i.Sequence, p.Key + "-" + i.Sequence, i.Title, i.DescriptionHtml, i.StateId, i.KindId, i.Priority.ToString(),
            i.ParentId, parent is null ? null : p.Key + "-" + parent.Sequence, parent?.Title, i.StartDate, i.DueDate, i.EstimatePoints,
            i.SprintId, sprint?.Name, i.IsDraft, i.ArchivedAt is not null,
            users.Select(u => new ItemUser(u.Id, u.DisplayName, u.AvatarUrl)).ToList(), labels, moduleIds, subscribed,
            p.Id, p.Key, p.Name, i.CompletedAt, i.UpdatedAt, i.CreatedAt);
    }

    private static async Task<CommentDto> ToCommentDto(Comment c, Guid uid, TwDbContext db, CancellationToken ct)
    {
        var author = await db.Set<Modules.Identity.User>().FirstOrDefaultAsync(u => u.Id == c.AuthorId, ct);
        var reactions = await db.Set<Reaction>().Where(r => r.TargetType == "comment" && r.TargetId == c.Id).ToListAsync(ct);
        var grouped = reactions.GroupBy(r => r.Emoji).Select(gr => new ReactionGroup(gr.Key, gr.Count(), gr.Any(r => r.UserId == uid))).ToList();
        return new CommentDto(c.Id, c.AuthorId, author?.DisplayName ?? "?", author?.AvatarUrl, c.BodyHtml, c.ParentId, c.EditedAt, grouped, c.CreatedAt);
    }
}
