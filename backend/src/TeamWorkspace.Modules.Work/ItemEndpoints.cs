using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using TeamWorkspace.Modules.Workspaces;
using TeamWorkspace.SharedKernel;

namespace TeamWorkspace.Modules.Work;

public sealed record ArchivedStateResponse(bool Archived);
public sealed record ItemMoveResponse(Guid Id, Guid StateId, double SortOrder);
public sealed record BulkAffectedResponse(int Affected);
public sealed record ItemLinkResponse(Guid Id, string? Title, string Url, DateTimeOffset CreatedAt);
public sealed record ItemRelationResponse(Guid Id, string Type, Guid OtherId, string? OtherTitle, int? OtherSequence);
public sealed record SubscribeStateResponse(bool Subscribed);
public sealed record DescriptionVersionResponse(Guid Id, string Html, string? Text, Guid? SavedBy, DateTimeOffset CreatedAt);
public sealed record WorkspaceActivityResponse(Guid Id, string Action, string? Field, string? OldValue, string? NewValue, DateTimeOffset CreatedAt, string Actor, Guid ItemId, string ItemKey, Guid? ProjectId,
    string? ItemTitle = null, string? ProjectName = null, string? ProjectColor = null, string? OldDisplay = null, string? NewDisplay = null);
public sealed record AnalyticsStateCount(string Name, string Color, int Count);
public sealed record AnalyticsPriorityCount(string Priority, int Count);
public sealed record AnalyticsVelocityPoint(string Sprint, int Done);
public sealed record AnalyticsWorkloadEntry(string Name, int Open);
public sealed record ProjectProgressResponse(Guid Id, string Name, string Key, string Color, string Icon, int Total, int Done, double Rate);
public sealed record WorkspaceAnalyticsResponse(int TotalItems, int Completed, int Overdue, int ActiveSprints,
    List<AnalyticsStateCount> ByState, List<AnalyticsPriorityCount> ByPriority, List<AnalyticsVelocityPoint> Velocity, List<AnalyticsWorkloadEntry> Workload,
    int TotalProjects, int Members, List<ProjectProgressResponse> PerProject);
public sealed record ItemCreateRequest(string Title, bool IsDraft = false, string? DescriptionHtml = null, Guid? StateId = null, Guid? KindId = null, string? Priority = null,
    Guid? ParentId = null, DateOnly? StartDate = null, DateOnly? DueDate = null, int? EstimatePoints = null, Guid? SprintId = null, Guid? TeamId = null,
    Guid? MilestoneId = null, Guid? ReleaseId = null, Guid? TemplateId = null,
    List<Guid>? AssigneeIds = null, List<Guid>? LabelIds = null, List<Guid>? ModuleIds = null, Dictionary<Guid, System.Text.Json.JsonElement>? CustomValues = null);
public sealed record ItemUpdateRequest(string? Title = null, string? DescriptionHtml = null, Guid? StateId = null, Guid? KindId = null, string? Priority = null,
    Guid? ParentId = null, DateOnly? StartDate = null, DateOnly? DueDate = null, bool ClearStartDate = false, bool ClearDueDate = false, bool ClearEstimate = false,
    int? EstimatePoints = null, Guid? SprintId = null, bool ClearSprint = false, Guid? TeamId = null, bool ClearTeam = false,
    Guid? MilestoneId = null, bool ClearMilestone = false, Guid? ReleaseId = null, bool ClearRelease = false,
    List<Guid>? AssigneeIds = null, List<Guid>? LabelIds = null, List<Guid>? ModuleIds = null, bool? IsDraft = null, Dictionary<Guid, System.Text.Json.JsonElement>? CustomValues = null);
public sealed record ItemMoveRequest(Guid StateId, double? SortOrder = null);
public sealed record BulkRequest(List<Guid> Ids, string Action, string? Value = null);
public sealed record CommentRequest(string BodyHtml, string? BodyText = null, Guid? ParentId = null);
public sealed record ReactionRequest(string Emoji);
public sealed record ItemLinkRequest(string Title, string Url);
public sealed record RelationRequest(Guid OtherItemId, string Type);

public sealed record ItemSummary(Guid Id, int Sequence, string Key, string Title, Guid StateId, string StateName, string StateColor, string StateGroup,
    Guid? KindId, string? KindName, string Priority, Guid? ParentId, DateOnly? StartDate, DateOnly? DueDate, int? EstimatePoints,
    Guid? SprintId, Guid? TeamId, string? TeamName, string? TeamColor, double SortOrder, bool IsDraft, bool Archived, List<ItemUser> Assignees, List<LabelDto> Labels,
    int SubtaskCount, int CommentCount, DateTimeOffset UpdatedAt, DateTimeOffset CreatedAt);
public sealed record ItemDetail(Guid Id, int Sequence, string Key, string Title, string DescriptionHtml, Guid StateId, Guid? KindId,
    string Priority, Guid? ParentId, string? ParentKey, string? ParentTitle, DateOnly? StartDate, DateOnly? DueDate, int? EstimatePoints,
    Guid? SprintId, string? SprintName, Guid? TeamId, string? TeamName, string? TeamColor, bool IsDraft, bool Archived, List<ItemUser> Assignees, List<LabelDto> Labels, List<Guid> ModuleIds,
    bool Subscribed, Guid ProjectId, string ProjectKey, string ProjectName, DateTimeOffset? CompletedAt, DateTimeOffset UpdatedAt, DateTimeOffset CreatedAt,
    Guid? MilestoneId = null, string? MilestoneName = null, Guid? ReleaseId = null, string? ReleaseName = null,
    List<CustomFieldValueDto>? CustomValues = null, int WorklogMinutes = 0, int PendingApprovals = 0, bool RequireApprovalToComplete = false);
public sealed record ItemUser(Guid Id, string DisplayName, string? AvatarUrl = null);
public sealed record CommentDto(Guid Id, Guid AuthorId, string AuthorName, string? AuthorAvatar, string BodyHtml, Guid? ParentId,
    DateTimeOffset? EditedAt, List<ReactionGroup> Reactions, DateTimeOffset CreatedAt);
public sealed record ReactionGroup(string Emoji, int Count, bool Mine);
public sealed record ActivityDto(Guid Id, string Action, string? Field, string? OldValue, string? NewValue, string ActorName, DateTimeOffset CreatedAt);
public sealed record PagedResult<T>(List<T> Items, int Total, int Page, int PageSize);
public sealed record SearchItemResult(Guid Id, string Title, int Sequence, string Key, Guid ProjectId, string ProjectName);
public sealed record SearchProjectResult(Guid Id, string Name, string Key, string? Icon, string Color);
public sealed record SearchResponse(List<SearchItemResult> Items, List<SearchProjectResult> Projects);
public sealed record DraftItemResponse(Guid Id, string Key, string Title, string Priority, DateOnly? DueDate, string StateName, string StateColor,
    Guid ProjectId, string ProjectName, string ProjectColor, DateTimeOffset UpdatedAt);

public sealed partial class WorkModule
{
    public void MapItemEndpoints(IEndpointRouteBuilder root)
    {
        var g = root.MapGroup("/api/v1/workspaces/{slug}/projects/{pid:guid}/items").WithTags("WorkItems").RequireAuthorization();

        // mọi thay đổi (POST/PATCH/DELETE) thành công → báo cho những người đang mở bảng Kanban của project để tự làm mới
        g.AddEndpointFilter(async (ctx, next) =>
        {
            var result = await next(ctx);
            var http = ctx.HttpContext;
            if (!HttpMethods.IsGet(http.Request.Method) && http.Request.RouteValues["pid"] is string pid && Guid.TryParse(pid, out var pidGuid))
            {
                var pusher = http.RequestServices.GetRequiredService<IRealtimePusher>();
                var by = http.RequestServices.GetRequiredService<ICurrentUser>().UserId;
                await pusher.PushToGroupAsync("board-" + pidGuid, "board-changed", new { projectId = pidGuid.ToString(), by = by?.ToString() }, http.RequestAborted);
            }
            return result;
        });

        // ---------- list + filter ----------
        g.MapGet("/", async (string slug, Guid pid, ICurrentUser me, TwDbContext db, CancellationToken ct,
            Guid? stateId, Guid? sprintId, Guid? moduleId, Guid? kindId, Guid? assigneeId, Guid? createdById, Guid? subscriberId, Guid? labelId, Guid? parentId, Guid? teamId,
            Guid? milestoneId, Guid? releaseId,
            string? priority, string? stateGroup, string? q, bool? subtasksOnly, bool? includeSubtasks, bool? archived, bool? drafts,
            string? sort, bool? sortDesc, int? page, int? pageSize) =>
        {
            var (_, p, _, _) = await ProjectAccess.RequireReadAsync(db, slug, pid, me.RequiredUserId, ct);
            var query = db.Set<WorkItem>().Where(i => i.ProjectId == p.Id);
            query = archived == true ? query.Where(i => i.ArchivedAt != null) : query.Where(i => i.ArchivedAt == null);
            query = query.Where(i => i.IsDraft == (drafts == true));
            if (includeSubtasks != true && parentId is null) query = query.Where(i => i.ParentId == null);
            if (subtasksOnly == true) query = query.Where(i => i.ParentId != null);
            if (stateId is not null) query = query.Where(i => i.StateId == stateId);
            if (sprintId is not null) query = query.Where(i => i.SprintId == sprintId);
            if (teamId is not null) query = query.Where(i => i.TeamId == teamId);
            if (kindId is not null) query = query.Where(i => i.KindId == kindId);
            if (parentId is not null) query = query.Where(i => i.ParentId == parentId);
            if (milestoneId is not null) query = query.Where(i => i.MilestoneId == milestoneId);
            if (releaseId is not null) query = query.Where(i => i.ReleaseId == releaseId);
            if (Enum.TryParse<Priority>(priority, true, out var pr)) query = query.Where(i => i.Priority == pr);
            if (!string.IsNullOrWhiteSpace(q)) { var t = q.Trim().ToLower(); query = query.Where(i => i.Title.ToLower().Contains(t) || i.DescriptionText.ToLower().Contains(t)); }
            if (stateGroup is not null && Enum.TryParse<StateGroup>(stateGroup, true, out var sgr))
            {
                var stateIds = await db.Set<WorkflowState>().Where(s => s.ProjectId == p.Id && s.Group == sgr).Select(s => s.Id).ToListAsync(ct);
                query = query.Where(i => stateIds.Contains(i.StateId));
            }
            if (assigneeId is not null) { var ids = db.Set<WorkItemAssignee>().Where(a => a.UserId == assigneeId).Select(a => a.ItemId); query = query.Where(i => ids.Contains(i.Id)); }
            if (createdById is not null) query = query.Where(i => i.CreatedBy == createdById);
            if (subscriberId is not null) { var ids = db.Set<ItemSubscriber>().Where(x => x.UserId == subscriberId).Select(x => x.ItemId); query = query.Where(i => ids.Contains(i.Id)); }
            if (labelId is not null) { var ids = db.Set<WorkItemLabel>().Where(l => l.LabelId == labelId).Select(l => l.ItemId); query = query.Where(i => ids.Contains(i.Id)); }
            if (moduleId is not null) { var ids = db.Set<WorkItemModule>().Where(m => m.ModuleId == moduleId).Select(m => m.ItemId); query = query.Where(i => ids.Contains(i.Id)); }

            var total = await query.CountAsync(ct);
            var desc = sortDesc == true;
            query = sort switch
            {
                "due" => desc ? query.OrderByDescending(i => i.DueDate == null).ThenByDescending(i => i.DueDate) : query.OrderBy(i => i.DueDate == null).ThenBy(i => i.DueDate),
                "priority" => desc ? query.OrderBy(i => i.Priority) : query.OrderByDescending(i => i.Priority),
                "created" => desc ? query.OrderBy(i => i.CreatedAt) : query.OrderByDescending(i => i.CreatedAt),
                "updated" => desc ? query.OrderBy(i => i.UpdatedAt) : query.OrderByDescending(i => i.UpdatedAt),
                "title" => desc ? query.OrderByDescending(i => i.Title) : query.OrderBy(i => i.Title),
                "sequence" => desc ? query.OrderByDescending(i => i.Sequence) : query.OrderBy(i => i.Sequence),
                _ => query.OrderBy(i => i.SortOrder),
            };
            var size = pageSize is null or < 1 or > 200 ? 100 : pageSize.Value;
            var pg = page is null or < 1 ? 1 : page.Value;
            var rows = await query.Skip((pg - 1) * size).Take(size).ToListAsync(ct);
            var items = await ToSummaries(rows, p, db, ct);
            return TypedResults.Ok(new PagedResult<ItemSummary>(items, total, pg, size));
        });

        // ---------- create ----------
        g.MapPost("/", async (string slug, Guid pid, ItemCreateRequest r, ICurrentUser me, TwDbContext db, IEventBus bus, CancellationToken ct) =>
        {
            var uid = me.RequiredUserId;
            var (_, p, _, _) = await ProjectAccess.RequireWriteAsync(db, slug, pid, uid, ct);
            new Validation().Required(r.Title, "title", "Tiêu đề", 255, 1).ThrowIfInvalid();
            if (p.ArchivedAt is not null) throw ApiException.BadRequest("Project đã lưu trữ, không thể tạo công việc mới.");

            // áp mẫu công việc: các trường trong request vẫn thắng payload mẫu
            var tpl = r.TemplateId is null ? null
                : await db.Set<WorkTemplate>().FirstOrDefaultAsync(t => t.Id == r.TemplateId && t.Scope == TemplateScope.Item && t.WorkspaceId == p.WorkspaceId && (t.ProjectId == null || t.ProjectId == p.Id), ct)
                    ?? throw ApiException.BadRequest("Mẫu công việc không tồn tại.");
            string? tplDesc = null; List<Guid>? tplAssignees = null; List<Guid>? tplLabels = null; List<Guid>? tplModules = null;
            string? tplPriority = null; Guid? tplKindId = null, tplStateId = null, tplMilestoneId = null, tplReleaseId = null;
            int? tplEstimate = null, tplDueOffset = null;
            if (tpl is not null)
            {
                try
                {
                    var pl = System.Text.Json.JsonDocument.Parse(tpl.PayloadJson).RootElement;
                    tplDesc = pl.TryGetProperty("descriptionHtml", out var d) ? d.GetString() : null;
                    tplAssignees = ReadGuidList(pl, "assigneeIds"); tplLabels = ReadGuidList(pl, "labelIds"); tplModules = ReadGuidList(pl, "moduleIds");
                    tplPriority = pl.TryGetProperty("priority", out var ppr) && ppr.ValueKind == System.Text.Json.JsonValueKind.String ? ppr.GetString() : null;
                    tplKindId = ReadGuid(pl, "kindId"); tplStateId = ReadGuid(pl, "stateId"); tplMilestoneId = ReadGuid(pl, "milestoneId"); tplReleaseId = ReadGuid(pl, "releaseId");
                    tplEstimate = pl.TryGetProperty("estimatePoints", out var pest) && pest.TryGetInt32(out var est) ? est : null;
                    tplDueOffset = pl.TryGetProperty("dueOffsetDays", out var poff) && poff.TryGetInt32(out var offDays) ? offDays : null;
                }
                catch (System.Text.Json.JsonException) { }
            }

            var stateId = r.StateId ?? tplStateId;
            if (stateId is null || !await db.Set<WorkflowState>().AnyAsync(s => s.Id == stateId && s.ProjectId == p.Id, ct))
                stateId = await db.Set<WorkflowState>().Where(s => s.ProjectId == p.Id && s.IsDefault).Select(s => (Guid?)s.Id).FirstOrDefaultAsync(ct)
                    ?? await db.Set<WorkflowState>().Where(s => s.ProjectId == p.Id).OrderBy(s => s.Position).Select(s => (Guid?)s.Id).FirstOrDefaultAsync(ct)
                    ?? throw ApiException.BadRequest("Project chưa có trạng thái nào.");

            if (r.ParentId is not null && !await db.Set<WorkItem>().AnyAsync(i => i.Id == r.ParentId && i.ProjectId == p.Id, ct))
                throw ApiException.BadRequest("Công việc cha không tồn tại.");

            if (r.MilestoneId is not null && !await db.Set<Milestone>().AnyAsync(m => m.Id == r.MilestoneId && m.ProjectId == p.Id, ct))
                throw ApiException.BadRequest("Mốc bàn giao không tồn tại.", "milestoneId");
            if (r.ReleaseId is not null && !await db.Set<Release>().AnyAsync(x => x.Id == r.ReleaseId && x.ProjectId == p.Id, ct))
                throw ApiException.BadRequest("Phiên bản phát hành không tồn tại.", "releaseId");

            // id từ mẫu chỉ áp khi còn tồn tại trong project (mẫu có thể cũ)
            var effKind = r.KindId ?? (tplKindId is not null && await db.Set<ItemKind>().AnyAsync(k => k.Id == tplKindId && k.ProjectId == p.Id, ct) ? tplKindId : null);
            var effMilestone = r.MilestoneId ?? (tplMilestoneId is not null && await db.Set<Milestone>().AnyAsync(m => m.Id == tplMilestoneId && m.ProjectId == p.Id, ct) ? tplMilestoneId : null);
            var effRelease = r.ReleaseId ?? (tplReleaseId is not null && await db.Set<Release>().AnyAsync(x => x.Id == tplReleaseId && x.ProjectId == p.Id, ct) ? tplReleaseId : null);
            var effDue = r.DueDate ?? (tplDueOffset is { } off ? DateOnly.FromDateTime(DateTime.UtcNow).AddDays(off) : null);

            var minSort = await db.Set<WorkItem>().Where(i => i.ProjectId == p.Id && i.StateId == stateId).MinAsync(i => (double?)i.SortOrder, ct) ?? 65535;
            var item = new WorkItem
            {
                ProjectId = p.Id, WorkspaceId = p.WorkspaceId, Sequence = await ItemSeq.NextAsync(db, p.Id, ct),
                Title = r.Title.Trim(), DescriptionHtml = SanitizeHtml(r.DescriptionHtml ?? tplDesc ?? ""),
                DescriptionText = StripHtml(r.DescriptionHtml ?? tplDesc ?? ""), StateId = stateId.Value, KindId = effKind,
                Priority = Enum.TryParse<Priority>(r.Priority ?? tplPriority, true, out var pri) ? pri : Priority.None,
                ParentId = r.ParentId, StartDate = r.StartDate, DueDate = effDue, EstimatePoints = r.EstimatePoints ?? tplEstimate,
                SprintId = r.SprintId, TeamId = r.TeamId, MilestoneId = effMilestone, ReleaseId = effRelease,
                SortOrder = minSort - 1024, IsDraft = r.IsDraft, CreatedBy = uid,
            };
            db.Add(item);
            db.Add(new ItemSubscriber { ItemId = item.Id, UserId = uid });
            foreach (var a in (r.AssigneeIds ?? tplAssignees ?? []).Distinct()) db.Add(new WorkItemAssignee { ItemId = item.Id, UserId = a });
            foreach (var l in (r.LabelIds ?? tplLabels ?? []).Distinct()) db.Add(new WorkItemLabel { ItemId = item.Id, LabelId = l });
            foreach (var m in (r.ModuleIds ?? tplModules ?? []).Distinct()) db.Add(new WorkItemModule { ItemId = item.Id, ModuleId = m });
            if (r.CustomValues is { Count: > 0 }) await SetCustomValuesAsync(db, item, uid, r.CustomValues, ct);
            ActivityLog.Add(db, item.Id, uid, "created");
            await Automations.RunForItemAsync(db, bus, slug, p, item, AutomationTrigger.ItemCreated, null, ct);
            await db.SaveChangesAsync(ct);
            await bus.PublishAsync(new WorkItemEvent(p.WorkspaceId, slug, p.Id, p.Key, item.Id, p.Key + "-" + item.Sequence, item.Title, "created", uid, (r.AssigneeIds ?? tplAssignees ?? []).Distinct().ToList(), [], ["created"], [uid], null), ct);
            return TypedResults.Created("", await ToDetail(item, uid, db, ct));
        });

        // ---------- detail/update/delete ----------
        g.MapGet("/{iid:guid}", async (string slug, Guid pid, Guid iid, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var (_, p, _, _) = await ProjectAccess.RequireReadAsync(db, slug, pid, me.RequiredUserId, ct);
            var item = await db.Set<WorkItem>().FirstOrDefaultAsync(i => i.Id == iid && i.ProjectId == p.Id, ct) ?? throw ApiException.NotFound();
            return TypedResults.Ok(await ToDetail(item, me.RequiredUserId, db, ct));
        });

        g.MapPatch("/{iid:guid}", async (string slug, Guid pid, Guid iid, ItemUpdateRequest r, ICurrentUser me, TwDbContext db, IEventBus bus, CancellationToken ct) =>
        {
            var uid = me.RequiredUserId;
            var (_, p, wsm, pm) = await ProjectAccess.RequireWriteAsync(db, slug, pid, uid, ct);
            var item = await db.Set<WorkItem>().FirstOrDefaultAsync(i => i.Id == iid && i.ProjectId == p.Id, ct) ?? throw ApiException.NotFound();
            static string? Fmt(object? v) => v is DateOnly d ? d.ToString("yyyy-MM-dd", System.Globalization.CultureInfo.InvariantCulture) : v?.ToString();
            void Log(string field, object? oldV, object? newV) => ActivityLog.Add(db, item.Id, uid, "updated", field, Fmt(oldV), Fmt(newV));

            if (r.Title is not null && r.Title.Trim() != item.Title) { new Validation().Required(r.Title, "title", "Tiêu đề", 255, 1).ThrowIfInvalid(); Log("title", item.Title, r.Title.Trim()); item.Title = r.Title.Trim(); }
            if (r.DescriptionHtml is not null && r.DescriptionHtml != item.DescriptionHtml)
            {
                db.Add(new DescriptionVersion { ItemId = item.Id, Html = item.DescriptionHtml, Text = item.DescriptionText, SavedBy = uid });
                item.DescriptionHtml = SanitizeHtml(r.DescriptionHtml);
                item.DescriptionText = StripHtml(r.DescriptionHtml);
                Log("description", null, null);
            }
            var stateChanged = r.StateId is not null && r.StateId != item.StateId;
            if (stateChanged)
            {
                if (!await db.Set<WorkflowState>().AnyAsync(s => s.Id == r.StateId && s.ProjectId == p.Id, ct)) throw ApiException.BadRequest("Trạng thái không hợp lệ.", "stateId");
                await WorkflowGuard.CheckTransitionAsync(db, p, item, r.StateId!.Value, wsm, pm, ct);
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
            if (r.TeamId is not null) { Log("team", item.TeamId, r.TeamId); item.TeamId = r.TeamId == Guid.Empty ? null : r.TeamId; }
            if (r.ClearTeam) { item.TeamId = null; Log("team", "set", null); }
            if (r.MilestoneId is not null)
            {
                if (r.MilestoneId != Guid.Empty && !await db.Set<Milestone>().AnyAsync(m => m.Id == r.MilestoneId && m.ProjectId == p.Id, ct)) throw ApiException.BadRequest("Mốc bàn giao không tồn tại.", "milestoneId");
                Log("milestone", item.MilestoneId, r.MilestoneId); item.MilestoneId = r.MilestoneId == Guid.Empty ? null : r.MilestoneId;
            }
            if (r.ClearMilestone) { item.MilestoneId = null; Log("milestone", "set", null); }
            if (r.ReleaseId is not null)
            {
                if (r.ReleaseId != Guid.Empty && !await db.Set<Release>().AnyAsync(x => x.Id == r.ReleaseId && x.ProjectId == p.Id, ct)) throw ApiException.BadRequest("Phiên bản phát hành không tồn tại.", "releaseId");
                Log("release", item.ReleaseId, r.ReleaseId); item.ReleaseId = r.ReleaseId == Guid.Empty ? null : r.ReleaseId;
            }
            if (r.ClearRelease) { item.ReleaseId = null; Log("release", "set", null); }
            if (r.IsDraft is not null && item.IsDraft != r.IsDraft) { item.IsDraft = r.IsDraft.Value; Log("draft", !r.IsDraft, r.IsDraft); }
            if (r.CustomValues is { Count: > 0 }) await SetCustomValuesAsync(db, item, uid, r.CustomValues, ct);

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
            var grp = await db.Set<WorkflowState>().Where(s => s.Id == item.StateId).Select(s => s.Group).FirstOrDefaultAsync(ct);
            item.CompletedAt = WorkflowGuard.DoneGroups.Contains(grp) ? item.CompletedAt ?? DateTimeOffset.UtcNow : null;
            if (stateChanged) await Automations.RunForItemAsync(db, bus, slug, p, item, AutomationTrigger.StateChanged, item.StateId, ct);

            await db.SaveChangesAsync(ct);
            var subs = await db.Set<ItemSubscriber>().Where(s => s.ItemId == item.Id).Select(s => s.UserId).ToListAsync(ct);
            await bus.PublishAsync(new WorkItemEvent(p.WorkspaceId, slug, p.Id, p.Key, item.Id, p.Key + "-" + item.Sequence, item.Title, "updated", uid, (r.AssigneeIds ?? prevAssignees ?? []).Distinct().ToList(), prevAssignees ?? [], [], subs, null), ct);
            return TypedResults.Ok(await ToDetail(item, uid, db, ct));
        });

        g.MapDelete("/{iid:guid}", async (string slug, Guid pid, Guid iid, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var (_, p, _, _) = await ProjectAccess.RequireWriteAsync(db, slug, pid, me.RequiredUserId, ct);
            var item = await db.Set<WorkItem>().FirstOrDefaultAsync(i => i.Id == iid && i.ProjectId == p.Id, ct) ?? throw ApiException.NotFound();
            item.DeletedAt = DateTimeOffset.UtcNow;
            var children = await db.Set<WorkItem>().Where(i => i.ParentId == item.Id).ToListAsync(ct);
            foreach (var c in children) c.ParentId = null;
            await db.SaveChangesAsync(ct);
            return TypedResults.NoContent();
        });

        g.MapPost("/{iid:guid}/archive", async (string slug, Guid pid, Guid iid, bool? restore, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var (_, p, _, _) = await ProjectAccess.RequireWriteAsync(db, slug, pid, me.RequiredUserId, ct);
            var item = await db.Set<WorkItem>().FirstOrDefaultAsync(i => i.Id == iid && i.ProjectId == p.Id, ct) ?? throw ApiException.NotFound();
            item.ArchivedAt = restore == true ? null : DateTimeOffset.UtcNow;
            ActivityLog.Add(db, item.Id, me.RequiredUserId, restore == true ? "restored" : "archived");
            await db.SaveChangesAsync(ct);
            return TypedResults.Ok(new ArchivedStateResponse(item.ArchivedAt is not null));
        });

        // kanban move
        g.MapPost("/{iid:guid}/move", async (string slug, Guid pid, Guid iid, ItemMoveRequest r, ICurrentUser me, TwDbContext db, IEventBus bus, CancellationToken ct) =>
        {
            var uid = me.RequiredUserId;
            var (_, p, wsm, pm) = await ProjectAccess.RequireWriteAsync(db, slug, pid, uid, ct);
            var item = await db.Set<WorkItem>().FirstOrDefaultAsync(i => i.Id == iid && i.ProjectId == p.Id, ct) ?? throw ApiException.NotFound();
            if (!await db.Set<WorkflowState>().AnyAsync(s => s.Id == r.StateId && s.ProjectId == p.Id, ct)) throw ApiException.BadRequest("Trạng thái không hợp lệ.");
            if (item.StateId != r.StateId)
            {
                await WorkflowGuard.CheckTransitionAsync(db, p, item, r.StateId, wsm, pm, ct);
                ActivityLog.Add(db, item.Id, uid, "updated", "state", item.StateId.ToString(), r.StateId.ToString());
                item.StateId = r.StateId;
                var grp = await db.Set<WorkflowState>().Where(s => s.Id == item.StateId).Select(s => s.Group).FirstOrDefaultAsync(ct);
                item.CompletedAt = WorkflowGuard.DoneGroups.Contains(grp) ? item.CompletedAt ?? DateTimeOffset.UtcNow : null;
                await Automations.RunForItemAsync(db, bus, slug, p, item, AutomationTrigger.StateChanged, item.StateId, ct);
            }
            if (r.SortOrder is not null) item.SortOrder = r.SortOrder.Value;
            await db.SaveChangesAsync(ct);
            return TypedResults.Ok(new ItemMoveResponse(item.Id, item.StateId, item.SortOrder));
        });

        // bulk ops
        g.MapPost("/bulk", async (string slug, Guid pid, BulkRequest r, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var uid = me.RequiredUserId;
            var (_, p, wsm, pm) = await ProjectAccess.RequireWriteAsync(db, slug, pid, uid, ct);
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
                        {
                            await WorkflowGuard.CheckTransitionAsync(db, p, item, st, wsm, pm, ct);
                            item.StateId = st; ActivityLog.Add(db, item.Id, uid, "updated", "state", null, r.Value);
                        }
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
            return TypedResults.Ok(new BulkAffectedResponse(count));
        });

        // ---------- comments ----------
        var cg = root.MapGroup("/api/v1/workspaces/{slug}/projects/{pid:guid}/items/{iid:guid}").WithTags("WorkItems").RequireAuthorization();

        cg.MapGet("/comments", async (string slug, Guid pid, Guid iid, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            await ProjectAccess.RequireReadAsync(db, slug, pid, me.RequiredUserId, ct);
            var rows = await db.Set<Comment>().Where(c => c.ItemId == iid).OrderBy(c => c.CreatedAt).ToListAsync(ct);
            var result = new List<CommentDto>();
            foreach (var c in rows) result.Add(await ToCommentDto(c, me.RequiredUserId, db, ct));
            return TypedResults.Ok(result);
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
            var mentionIds = await ResolveMentionsAsync(db, proj.WorkspaceId, c.BodyText, ct);
            await bus.PublishAsync(new CommentEvent(proj.WorkspaceId, slug, pid, proj.Key, iid, proj.Key + "-" + wi.Sequence, wi.Title, c.Id, uid, c.BodyText.Length > 120 ? c.BodyText[..120] : c.BodyText, mentionIds, subIds), ct);
            return TypedResults.Created("", await ToCommentDto(c, uid, db, ct));
        });

        cg.MapPatch("/comments/{cid:guid}", async (string slug, Guid pid, Guid iid, Guid cid, CommentRequest r, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var uid = me.RequiredUserId;
            await ProjectAccess.RequireWriteAsync(db, slug, pid, uid, ct);
            var c = await db.Set<Comment>().FirstOrDefaultAsync(x => x.Id == cid && x.ItemId == iid, ct) ?? throw ApiException.NotFound();
            if (c.AuthorId != uid) throw ApiException.Forbidden("Chỉ tác giả mới được sửa bình luận.");
            c.BodyHtml = SanitizeHtml(r.BodyHtml); c.BodyText = StripHtml(r.BodyHtml); c.EditedAt = DateTimeOffset.UtcNow;
            await db.SaveChangesAsync(ct);
            return TypedResults.Ok(await ToCommentDto(c, uid, db, ct));
        });

        cg.MapDelete("/comments/{cid:guid}", async (string slug, Guid pid, Guid iid, Guid cid, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var uid = me.RequiredUserId;
            var (_, p, _, _) = await ProjectAccess.RequireWriteAsync(db, slug, pid, uid, ct);
            var c = await db.Set<Comment>().FirstOrDefaultAsync(x => x.Id == cid && x.ItemId == iid, ct) ?? throw ApiException.NotFound();
            if (c.AuthorId != uid) throw ApiException.Forbidden("Chỉ tác giả mới được xóa bình luận.");
            c.DeletedAt = DateTimeOffset.UtcNow;
            await db.SaveChangesAsync(ct);
            return TypedResults.NoContent();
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
            return TypedResults.NoContent();
        });

        cg.MapPost("/comments/{cid:guid}/reactions", async (string slug, Guid pid, Guid iid, Guid cid, ReactionRequest r, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var uid = me.RequiredUserId;
            await ProjectAccess.RequireWriteAsync(db, slug, pid, uid, ct);
            var existing = await db.Set<Reaction>().FirstOrDefaultAsync(x => x.TargetType == "comment" && x.TargetId == cid && x.UserId == uid && x.Emoji == r.Emoji, ct);
            if (existing is not null) db.Remove(existing);
            else db.Add(new Reaction { TargetType = "comment", TargetId = cid, UserId = uid, Emoji = r.Emoji });
            await db.SaveChangesAsync(ct);
            return TypedResults.NoContent();
        });

        // ---------- links ----------
        cg.MapGet("/links", async (string slug, Guid pid, Guid iid, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            await ProjectAccess.RequireReadAsync(db, slug, pid, me.RequiredUserId, ct);
            return TypedResults.Ok(await db.Set<ItemLink>().Where(l => l.ItemId == iid).Select(l => new ItemLinkResponse(l.Id, l.Title, l.Url, l.CreatedAt)).ToListAsync(ct));
        });

        cg.MapPost("/links", async (string slug, Guid pid, Guid iid, ItemLinkRequest r, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            await ProjectAccess.RequireWriteAsync(db, slug, pid, me.RequiredUserId, ct);
            var v = new Validation().Required(r.Title, "title", "Tiêu đề", 120, 1).Url(r.Url);
            v.ThrowIfInvalid();
            var l = new ItemLink { ItemId = iid, Title = r.Title.Trim(), Url = r.Url.Trim() };
            db.Add(l);
            await db.SaveChangesAsync(ct);
            return TypedResults.Created("", new ItemLinkResponse(l.Id, l.Title, l.Url, l.CreatedAt));
        });

        cg.MapDelete("/links/{lid:guid}", async (string slug, Guid pid, Guid iid, Guid lid, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            await ProjectAccess.RequireWriteAsync(db, slug, pid, me.RequiredUserId, ct);
            var l = await db.Set<ItemLink>().FirstOrDefaultAsync(x => x.Id == lid && x.ItemId == iid, ct) ?? throw ApiException.NotFound();
            l.DeletedAt = DateTimeOffset.UtcNow;
            await db.SaveChangesAsync(ct);
            return TypedResults.NoContent();
        });

        // ---------- relations ----------
        cg.MapGet("/relations", async (string slug, Guid pid, Guid iid, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            await ProjectAccess.RequireReadAsync(db, slug, pid, me.RequiredUserId, ct);
            var rows = await db.Set<ItemRelation>().Where(r => r.ItemId == iid || r.OtherItemId == iid).ToListAsync(ct);
            var itemIds = rows.SelectMany(r => new[] { r.ItemId, r.OtherItemId }).Distinct().ToList();
            var items = await db.Set<WorkItem>().Where(i => itemIds.Contains(i.Id)).Select(i => new { i.Id, i.Title, i.Sequence }).ToListAsync(ct);
            return TypedResults.Ok(rows.Select(r =>
            {
                var otherId = r.ItemId == iid ? r.OtherItemId : r.ItemId;
                var other = items.FirstOrDefault(x => x.Id == otherId);
                var type = r.ItemId == iid ? r.Type.ToString() : Inverse(r.Type).ToString();
                return new ItemRelationResponse(r.Id, type, otherId, other?.Title, other?.Sequence);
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
            return TypedResults.NoContent();
        });

        cg.MapDelete("/relations/{rid:guid}", async (string slug, Guid pid, Guid iid, Guid rid, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            await ProjectAccess.RequireWriteAsync(db, slug, pid, me.RequiredUserId, ct);
            var r = await db.Set<ItemRelation>().FirstOrDefaultAsync(x => x.Id == rid, ct) ?? throw ApiException.NotFound();
            db.Remove(r);
            await db.SaveChangesAsync(ct);
            return TypedResults.NoContent();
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
            return TypedResults.Ok(new SubscribeStateResponse(unsub != true));
        });

        // ---------- activity + versions ----------
        cg.MapGet("/activity", async (string slug, Guid pid, Guid iid, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            await ProjectAccess.RequireReadAsync(db, slug, pid, me.RequiredUserId, ct);
            var rows = await db.Set<ItemActivity>().Where(a => a.ItemId == iid).OrderByDescending(a => a.CreatedAt).Take(100).ToListAsync(ct);
            var userIds = rows.Where(a => a.ActorId != null).Select(a => a.ActorId!.Value).Distinct().ToList();
            var users = await db.Set<Modules.Identity.User>().Where(u => userIds.Contains(u.Id)).ToDictionaryAsync(u => u.Id, u => u.DisplayName, ct);
            return TypedResults.Ok(rows.Select(a => new ActivityDto(a.Id, a.Action, a.Field, a.OldValue, a.NewValue,
                a.ActorId is not null && users.TryGetValue(a.ActorId.Value, out var n) ? n : "Hệ thống", a.CreatedAt)));
        });

        cg.MapGet("/description-versions", async (string slug, Guid pid, Guid iid, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            await ProjectAccess.RequireReadAsync(db, slug, pid, me.RequiredUserId, ct);
            var rows = await db.Set<DescriptionVersion>().Where(v => v.ItemId == iid).OrderByDescending(v => v.CreatedAt).Take(20)
                .Select(v => new DescriptionVersionResponse(v.Id, v.Html, v.Text, v.SavedBy, v.CreatedAt)).ToListAsync(ct);
            return TypedResults.Ok(rows);
        });

        // ---------- search (command palette) ----------
        var sg = root.MapGroup("/api/v1/workspaces/{slug}").WithTags("Search").RequireAuthorization();

        // nhật ký hoạt động toàn workspace — tổng hợp từ mọi project user đọc được
        sg.MapGet("/activity", async (string slug, int? page, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var uid = me.RequiredUserId;
            var (ws, wsm) = await WsAccess.RequireAsync(db, slug, uid, WsRole.Guest, ct);
            var readable = await ProjectAccess.ReadableProjectIdsAsync(db, ws.Id, uid, wsm.Role, ct);
            var itemIds = await db.Set<WorkItem>().Where(i => readable.Contains(i.ProjectId)).Select(i => new { i.Id, i.ProjectId, i.Sequence, i.Title }).ToListAsync(ct);
            var itemMap = itemIds.ToDictionary(x => x.Id, x => x);
            var rows = await db.Set<ItemActivity>().Where(a => itemIds.Select(i => i.Id).Contains(a.ItemId))
                .OrderByDescending(a => a.CreatedAt).Skip(((page is null or < 1 ? 1 : page.Value) - 1) * 50).Take(50).ToListAsync(ct);
            var userIds = rows.Where(a => a.ActorId != null).Select(a => a.ActorId!.Value).Distinct().ToList();
            var users = await db.Set<Modules.Identity.User>().Where(u => userIds.Contains(u.Id)).ToDictionaryAsync(u => u.Id, u => u.DisplayName, ct);
            var projects = await db.Set<Project>().Where(p => readable.Contains(p.Id)).ToDictionaryAsync(p => p.Id, p => new { p.Key, p.Name, p.Color }, ct);
            var refIds = rows.Where(a => a.Field == "state" || a.Field == "assignees")
                .SelectMany(a => new[] { a.OldValue, a.NewValue }).Where(v => !string.IsNullOrEmpty(v))
                .SelectMany(v => v!.Split(',', StringSplitOptions.RemoveEmptyEntries)).Select(v => Guid.TryParse(v, out var g) ? g : Guid.Empty).Where(g => g != Guid.Empty).Distinct().ToList();
            var stateNames = await db.Set<WorkflowState>().Where(s => refIds.Contains(s.Id)).ToDictionaryAsync(s => s.Id, s => s.Name, ct);
            var userNames = await db.Set<Modules.Identity.User>().Where(u => refIds.Contains(u.Id)).ToDictionaryAsync(u => u.Id, u => u.DisplayName, ct);
            string? Show(string? field, string? v)
            {
                if (string.IsNullOrEmpty(v)) return null;
                if (field != "state" && field != "assignees") return v;
                var names = v.Split(',', StringSplitOptions.RemoveEmptyEntries).Select(x => Guid.TryParse(x, out var g)
                    ? (field == "state" ? stateNames.GetValueOrDefault(g) : userNames.GetValueOrDefault(g)) ?? "?" : x);
                return string.Join(", ", names);
            }
            return TypedResults.Ok(rows.Select(a =>
            {
                itemMap.TryGetValue(a.ItemId, out var it);
                var pr = it is not null ? projects.GetValueOrDefault(it.ProjectId) : null;
                var key = it is not null && pr is not null ? pr.Key + "-" + it.Sequence : "";
                return new WorkspaceActivityResponse(a.Id, a.Action, a.Field, a.OldValue, a.NewValue, a.CreatedAt,
                    a.ActorId is not null && users.TryGetValue(a.ActorId.Value, out var n) ? n : "Hệ thống",
                    a.ItemId, key, it?.ProjectId, it?.Title, pr?.Name, pr?.Color, Show(a.Field, a.OldValue), Show(a.Field, a.NewValue));
            }));
        });

        // bản nháp của chính user trên mọi project đọc được — trang "Nháp" ở sidebar
        sg.MapGet("/drafts", async (string slug, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var uid = me.RequiredUserId;
            var (ws, wsm) = await WsAccess.RequireAsync(db, slug, uid, WsRole.Guest, ct);
            var readable = await ProjectAccess.ReadableProjectIdsAsync(db, ws.Id, uid, wsm.Role, ct);
            var rows = await db.Set<WorkItem>().Where(i => readable.Contains(i.ProjectId) && i.IsDraft && i.ArchivedAt == null && i.CreatedBy == uid)
                .OrderByDescending(i => i.UpdatedAt).Take(200)
                .Join(db.Set<Project>(), i => i.ProjectId, p => p.Id, (i, p) => new { i, p })
                .Join(db.Set<WorkflowState>(), x => x.i.StateId, st => st.Id, (x, st) => new { x.i, x.p, st })
                .ToListAsync(ct);
            return TypedResults.Ok(rows.Select(x => new DraftItemResponse(x.i.Id, x.p.Key + "-" + x.i.Sequence, x.i.Title,
                x.i.Priority.ToString(), x.i.DueDate, x.st.Name, x.st.Color, x.p.Id, x.p.Name, x.p.Color, x.i.UpdatedAt)).ToList());
        });

        sg.MapGet("/search", async (string slug, string q, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var uid = me.RequiredUserId;
            var (ws, wsm) = await WsAccess.RequireAsync(db, slug, uid, WsRole.Guest, ct);
            if (string.IsNullOrWhiteSpace(q) || q.Trim().Length < 2) return TypedResults.Ok(new SearchResponse([], []));
            var readable = await ProjectAccess.ReadableProjectIdsAsync(db, ws.Id, uid, wsm.Role, ct);
            var t = q.Trim().ToLower();
            var items = await db.Set<WorkItem>().Where(i => readable.Contains(i.ProjectId) && i.ArchivedAt == null && (i.Title.ToLower().Contains(t) || i.DescriptionText.ToLower().Contains(t)))
                .OrderByDescending(i => i.UpdatedAt).Take(10)
                .Join(db.Set<Project>(), i => i.ProjectId, p => p.Id, (i, p) => new SearchItemResult(i.Id, i.Title, i.Sequence, p.Key + "-" + i.Sequence, p.Id, p.Name))
                .ToListAsync(ct);
            var projects = await db.Set<Project>().Where(p => readable.Contains(p.Id) && p.Name.ToLower().Contains(t)).Take(5)
                .Select(p => new SearchProjectResult(p.Id, p.Name, p.Key, p.Icon, p.Color)).ToListAsync(ct);
            return TypedResults.Ok(new SearchResponse(items, projects));
        });

        // ---------- analytics ----------
        sg.MapGet("/projects/{pid:guid}/analytics", async (string slug, Guid pid, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var (_, p, _, _) = await ProjectAccess.RequireReadAsync(db, slug, pid, me.RequiredUserId, ct);
            return TypedResults.Ok(await BuildAnalyticsAsync(db, [p.Id], ct));
        });

        sg.MapGet("/analytics", async (string slug, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var uid = me.RequiredUserId;
            var (ws, wsm) = await WsAccess.RequireAsync(db, slug, uid, WsRole.Guest, ct);
            var readable = await ProjectAccess.ReadableProjectIdsAsync(db, ws.Id, uid, wsm.Role, ct);
            var result = await BuildAnalyticsAsync(db, readable.ToList(), ct);

            // bổ sung tiến độ từng project để dashboard workspace có thể so sánh
            var projects = await db.Set<Project>().Where(p => readable.Contains(p.Id) && p.ArchivedAt == null).Select(p => new { p.Id, p.Name, p.Key, p.Color, p.Icon }).ToListAsync(ct);
            var states = await db.Set<WorkflowState>().Where(s => readable.Contains(s.ProjectId)).Select(s => new { s.Id, s.Group }).ToListAsync(ct);
            var doneIds = states.Where(s => s.Group is StateGroup.Completed or StateGroup.Cancelled).Select(s => s.Id).ToHashSet();
            var rows = await db.Set<WorkItem>().Where(i => readable.Contains(i.ProjectId) && i.ArchivedAt == null && !i.IsDraft)
                .Select(i => new { i.ProjectId, i.StateId }).ToListAsync(ct);
            var perProject = projects.Select(p =>
            {
                var pi = rows.Where(i => i.ProjectId == p.Id).ToList();
                var done = pi.Count(i => doneIds.Contains(i.StateId));
                return new ProjectProgressResponse(p.Id, p.Name, p.Key, p.Color, p.Icon, pi.Count, done, pi.Count == 0 ? 0 : Math.Round(done * 100.0 / pi.Count, 1));
            }).OrderByDescending(x => x.Total).ToList();
            var members = await db.Set<WorkspaceMember>().CountAsync(m => m.WorkspaceId == ws.Id, ct);

            return TypedResults.Ok(new WorkspaceAnalyticsResponse(
                result.TotalItems, result.Completed, result.Overdue, result.ActiveSprints,
                result.ByState, result.ByPriority, result.Velocity, result.Workload,
                projects.Count, members, perProject));
        });
    }

    public sealed record AnalyticsResult(
        int TotalItems, int Completed, int Overdue, int ActiveSprints,
        List<AnalyticsStateCount> ByState, List<AnalyticsPriorityCount> ByPriority, List<AnalyticsVelocityPoint> Velocity, List<AnalyticsWorkloadEntry> Workload);

    private static async Task<AnalyticsResult> BuildAnalyticsAsync(TwDbContext db, List<Guid> projectIds, CancellationToken ct)
    {
        var today = DateOnly.FromDateTime(DateTime.UtcNow);
        var items = await db.Set<WorkItem>().Where(i => projectIds.Contains(i.ProjectId) && i.ArchivedAt == null && !i.IsDraft)
            .Select(i => new { i.Id, i.StateId, i.Priority, i.CompletedAt, i.DueDate, i.SprintId }).ToListAsync(ct);
        var states = await db.Set<WorkflowState>().Where(s => projectIds.Contains(s.ProjectId))
            .Select(s => new { s.Id, s.Name, s.Color, s.Group }).ToListAsync(ct);
        var stateById = states.ToDictionary(s => s.Id);
        var closedGroups = new[] { StateGroup.Completed, StateGroup.Cancelled };
        bool Closed(Guid stateId) => stateById.TryGetValue(stateId, out var st) && closedGroups.Contains(st.Group);

        var byState = states
            .GroupBy(s => new { s.Name, s.Color })
            .Select(g => new AnalyticsStateCount(g.Key.Name, g.Key.Color, items.Count(i => stateById.TryGetValue(i.StateId, out var st) && st.Name == g.Key.Name)))
            .OrderByDescending(x => x.Count).ToList();
        var byPriority = Enum.GetValues<Priority>()
            .Select(pr => new AnalyticsPriorityCount(pr.ToString(), items.Count(i => i.Priority == pr)))
            .OrderByDescending(x => x.Count).ToList();

        var sprints = await db.Set<Sprint>().Where(s => projectIds.Contains(s.ProjectId) && s.ArchivedAt == null)
            .Select(s => new { s.Id, s.Name, s.StartDate, s.EndDate }).ToListAsync(ct);
        var activeSprints = sprints.Count(s => s.StartDate <= today && (s.EndDate == null || s.EndDate >= today));
        var velocity = sprints
            .OrderByDescending(s => s.EndDate ?? DateOnly.MaxValue).Take(6).Reverse()
            .Select(s => new AnalyticsVelocityPoint(s.Name, items.Count(i => i.SprintId == s.Id && i.CompletedAt != null)))
            .ToList();

        var openIds = items.Where(i => !Closed(i.StateId)).Select(i => i.Id).ToHashSet();
        var assignments = await db.Set<WorkItemAssignee>().Where(a => openIds.Contains(a.ItemId)).ToListAsync(ct);
        var userIds = assignments.Select(a => a.UserId).Distinct().ToList();
        var users = await db.Set<Modules.Identity.User>().Where(u => userIds.Contains(u.Id)).Select(u => new { u.Id, u.DisplayName }).ToListAsync(ct);
        var userNames = users.ToDictionary(u => u.Id, u => u.DisplayName);
        var workload = assignments.GroupBy(a => a.UserId)
            .Where(g => userNames.ContainsKey(g.Key))
            .Select(g => new AnalyticsWorkloadEntry(userNames[g.Key], g.Select(x => x.ItemId).Distinct().Count()))
            .OrderByDescending(x => x.Open).ToList();

        return new AnalyticsResult(
            items.Count,
            items.Count(i => Closed(i.StateId)),
            items.Count(i => i.DueDate < today && i.CompletedAt == null && !Closed(i.StateId)),
            activeSprints,
            byState, byPriority, velocity, workload);
    }

    private static List<Guid>? ReadGuidList(System.Text.Json.JsonElement pl, string prop)
    {
        if (!pl.TryGetProperty(prop, out var arr) || arr.ValueKind != System.Text.Json.JsonValueKind.Array) return null;
        var list = new List<Guid>();
        foreach (var e in arr.EnumerateArray())
            if (e.ValueKind == System.Text.Json.JsonValueKind.String && Guid.TryParse(e.GetString(), out var g)) list.Add(g);
        return list;
    }

    private static Guid? ReadGuid(System.Text.Json.JsonElement pl, string prop)
        => pl.TryGetProperty(prop, out var e) && e.ValueKind == System.Text.Json.JsonValueKind.String && Guid.TryParse(e.GetString(), out var g) ? g : null;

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

    /// <summary>Tìm mention dạng @email trong text, trả về userIds là member của workspace.</summary>
    private static async Task<List<Guid>> ResolveMentionsAsync(TwDbContext db, Guid workspaceId, string text, CancellationToken ct)
    {
        if (string.IsNullOrEmpty(text) || !text.Contains('@')) return [];
        var emails = System.Text.RegularExpressions.Regex.Matches(text, "@([\\w.+-]+@[\\w-]+\\.[\\w.]+)")
            .Select(m => m.Groups[1].Value.ToLowerInvariant()).Distinct().ToList();
        if (emails.Count == 0) return [];
        var memberIds = await db.Set<WorkspaceMember>().Where(m => m.WorkspaceId == workspaceId).Select(m => m.UserId).ToListAsync(ct);
        return await db.Set<Modules.Identity.User>()
            .Where(u => memberIds.Contains(u.Id) && u.Email != null && emails.Contains(u.Email.ToLower()))
            .Select(u => u.Id).ToListAsync(ct);
    }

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
        var teamIds = rows.Where(r => r.TeamId != null).Select(r => r.TeamId!.Value).Distinct().ToList();
        var teams = await db.Set<Modules.Workspaces.Team>().Where(t => teamIds.Contains(t.Id)).ToDictionaryAsync(t => t.Id, ct);

        return rows.Select(i =>
        {
            states.TryGetValue(i.StateId, out var st);
            return new ItemSummary(i.Id, i.Sequence, p.Key + "-" + i.Sequence, i.Title, i.StateId, st?.Name ?? "?", st?.Color ?? "#8a8f98",
                st?.Group.ToString() ?? "Unstarted", i.KindId, i.KindId is not null && kinds.TryGetValue(i.KindId.Value, out var k) ? k.Name : null,
                i.Priority.ToString(), i.ParentId, i.StartDate, i.DueDate, i.EstimatePoints, i.SprintId,
                i.TeamId, i.TeamId is not null && teams.TryGetValue(i.TeamId.Value, out var tm) ? tm.Name : null, i.TeamId is not null && teams.TryGetValue(i.TeamId.Value, out var tm2) ? tm2.Color : null, i.SortOrder, i.IsDraft,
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
        var team = i.TeamId is null ? null : await db.Set<Modules.Workspaces.Team>().FirstOrDefaultAsync(x => x.Id == i.TeamId, ct);
        var milestone = i.MilestoneId is null ? null : await db.Set<Milestone>().FirstOrDefaultAsync(x => x.Id == i.MilestoneId, ct);
        var release = i.ReleaseId is null ? null : await db.Set<Release>().FirstOrDefaultAsync(x => x.Id == i.ReleaseId, ct);
        var subscribed = await db.Set<ItemSubscriber>().AnyAsync(s => s.ItemId == i.Id && s.UserId == uid, ct);
        var customValues = await GetCustomValuesAsync(db, i, ct);
        var worklogMinutes = await db.Set<Worklog>().Where(w => w.ItemId == i.Id).SumAsync(w => (int?)w.Minutes, ct) ?? 0;
        var pendingApprovals = await db.Set<ItemApproval>().CountAsync(a => a.ItemId == i.Id && a.Status == ApprovalStatus.Pending, ct);
        return new ItemDetail(i.Id, i.Sequence, p.Key + "-" + i.Sequence, i.Title, i.DescriptionHtml, i.StateId, i.KindId, i.Priority.ToString(),
            i.ParentId, parent is null ? null : p.Key + "-" + parent.Sequence, parent?.Title, i.StartDate, i.DueDate, i.EstimatePoints,
            i.SprintId, sprint?.Name, i.TeamId, team?.Name, team?.Color, i.IsDraft, i.ArchivedAt is not null,
            users.Select(u => new ItemUser(u.Id, u.DisplayName, u.AvatarUrl)).ToList(), labels, moduleIds, subscribed,
            p.Id, p.Key, p.Name, i.CompletedAt, i.UpdatedAt, i.CreatedAt,
            i.MilestoneId, milestone?.Name, i.ReleaseId, release?.Name, customValues, worklogMinutes, pendingApprovals, p.RequireApprovalToComplete);
    }

    private static async Task<CommentDto> ToCommentDto(Comment c, Guid uid, TwDbContext db, CancellationToken ct)
    {
        var author = await db.Set<Modules.Identity.User>().FirstOrDefaultAsync(u => u.Id == c.AuthorId, ct);
        var reactions = await db.Set<Reaction>().Where(r => r.TargetType == "comment" && r.TargetId == c.Id).ToListAsync(ct);
        var grouped = reactions.GroupBy(r => r.Emoji).Select(gr => new ReactionGroup(gr.Key, gr.Count(), gr.Any(r => r.UserId == uid))).ToList();
        return new CommentDto(c.Id, c.AuthorId, author?.DisplayName ?? "?", author?.AvatarUrl, c.BodyHtml, c.ParentId, c.EditedAt, grouped, c.CreatedAt);
    }
}
