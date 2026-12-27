using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using TeamWorkspace.Modules.Work;
using TeamWorkspace.SharedKernel;

namespace TeamWorkspace.Modules.SkillBridgeLink;

public sealed record SbRealtimeEventPayload(
    string EventType,
    Guid TaskId,
    Guid? CommentId = null,
    Guid? ChecklistItemId = null,
    Guid? ActorUserId = null);

internal sealed record PendingProjectionState(
    List<(Guid SbProjectId, SbRealtimeEventPayload Payload)> RealtimeEvents);

/// <summary>
/// Intercepts TwDbContext.SaveChangesAsync for linked SkillBridge projects and updates
/// dbo.project_tasks, dbo.project_task_assignees, dbo.task_comments, dbo.task_checklist_items,
/// and dbo.project_activities inside the exact same transaction.
/// </summary>
public sealed class SkillBridgeProjectionHook(
    ICurrentUser currentUser,
    IntegrationOptions options,
    IHttpClientFactory httpClientFactory,
    ILogger<SkillBridgeProjectionHook> log,
    ForwardedWorkContext? forwarded = null,
    IRealtimePusher? pusher = null) : IWorkProjectionHook
{
    public const string HttpClientName = "SkillBridgeInternal";
    private static readonly TimeSpan VietnamOffset = TimeSpan.FromHours(7);

    public async Task<object?> PrepareAsync(TwDbContext db, CancellationToken ct)
    {
        if (!options.IsSkillBridge) return null;

        var itemEntries = db.ChangeTracker.Entries<WorkItem>()
            .Where(e => e.State is EntityState.Added or EntityState.Modified or EntityState.Deleted)
            .ToList();
        var assigneeEntries = db.ChangeTracker.Entries<WorkItemAssignee>()
            .Where(e => e.State is EntityState.Added or EntityState.Modified or EntityState.Deleted)
            .ToList();
        var commentEntries = db.ChangeTracker.Entries<Comment>()
            .Where(e => e.State is EntityState.Added or EntityState.Modified or EntityState.Deleted)
            .ToList();

        if (itemEntries.Count == 0 && assigneeEntries.Count == 0 && commentEntries.Count == 0)
            return null;

        var actorId = forwarded?.ActorId ?? currentUser.UserId;
        var now = DateTimeOffset.UtcNow;

        // Gather all affected item IDs (parents & children)
        var affectedItemIds = new HashSet<Guid>();
        var candidateProjectIds = new HashSet<Guid>();
        foreach (var e in itemEntries)
        {
            affectedItemIds.Add(e.Entity.Id);
            candidateProjectIds.Add(e.Entity.ProjectId);
            if (e.Entity.ParentId is { } pid) affectedItemIds.Add(pid);
        }
        foreach (var e in assigneeEntries) affectedItemIds.Add(e.Entity.ItemId);
        foreach (var e in commentEntries) affectedItemIds.Add(e.Entity.ItemId);

        // Load tracked/db items to resolve project IDs
        var itemLookup = await db.Set<WorkItem>().IgnoreQueryFilters().AsNoTracking()
            .Where(i => affectedItemIds.Contains(i.Id))
            .ToDictionaryAsync(i => i.Id, ct);
        foreach (var e in itemEntries)
        {
            itemLookup[e.Entity.Id] = e.Entity;
            if (e.Entity.ParentId is { } pid && itemLookup.TryGetValue(pid, out var parent))
                candidateProjectIds.Add(parent.ProjectId);
        }
        foreach (var i in itemLookup.Values)
            candidateProjectIds.Add(i.ProjectId);

        if (candidateProjectIds.Count == 0) return null;

        var linkedProjects = await db.Set<Project>().IgnoreQueryFilters().AsNoTracking()
            .Where(p => candidateProjectIds.Contains(p.Id) && p.SbProjectId != null)
            .ToDictionaryAsync(p => p.Id, p => p.SbProjectId!.Value, ct);

        if (linkedProjects.Count == 0) return null;

        // Preload states for affected linked projects
        var linkedProjectIds = linkedProjects.Keys.ToList();
        var states = await db.Set<WorkflowState>().IgnoreQueryFilters().AsNoTracking()
            .Where(s => linkedProjectIds.Contains(s.ProjectId))
            .ToDictionaryAsync(s => s.Id, ct);

        // Map UserId -> StudentProfile.Id for active students in these SkillBridge projects
        var sbProjectIds = linkedProjects.Values.Distinct().ToList();
        var studentMap = await (
            from pm in db.Set<SbProjectMember>().AsNoTracking()
            join sp in db.Set<SbStudentProfile>().AsNoTracking() on pm.StudentId equals sp.Id
            where sbProjectIds.Contains(pm.ProjectId) && pm.IsActive
            select new { pm.ProjectId, sp.UserId, StudentId = sp.Id, pm.Role }
        ).ToListAsync(ct);

        var studentIdByProjUser = studentMap
            .GroupBy(x => (x.ProjectId, x.UserId))
            .ToDictionary(g => g.Key, g => g.First().StudentId);

        var realtimeEvents = new List<(Guid, SbRealtimeEventPayload)>();

        // --- 1. Process top-level WorkItem FIRST so child checklist items added in the same SaveChanges see their parent SbProjectTask ---
        var orderedItemEntries = itemEntries.OrderBy(e => e.Entity.ParentId.HasValue ? 1 : 0).ToList();
        var changedTopItemIds = new HashSet<Guid>();
        foreach (var e in orderedItemEntries)
        {
            var item = e.Entity;
            if (!linkedProjects.TryGetValue(item.ProjectId, out var sbProjectId)) continue;

            if (item.ParentId is { } parentId)
            {
                await ProjectChecklistItemAsync(db, item, e.State, parentId, sbProjectId, states, actorId, now, realtimeEvents, ct);
                continue;
            }

            changedTopItemIds.Add(item.Id);
            var existing = await db.Set<SbProjectTask>().FirstOrDefaultAsync(t => t.Id == item.Id, ct);
            var state = states.GetValueOrDefault(item.StateId);
            var sbStatus = MapStatus(state);
            var sbPriority = MapPriority(item.Priority);
            var isDeleted = e.State == EntityState.Deleted
                || item.DeletedAt is not null
                || item.ArchivedAt is not null
                || item.IsDraft
                || state?.Group == StateGroup.Cancelled;

            var dueAt = ToVietnamEndOfDayUtc(item.DueDate);
            var title = Truncate(item.Title, 300) ?? "Công việc";
            var desc = Truncate(string.IsNullOrWhiteSpace(item.DescriptionText) ? null : item.DescriptionText, 4000);
            var sortOrder = (int)Math.Clamp(Math.Round(item.SortOrder), int.MinValue, int.MaxValue);

            if (existing is null)
            {
                if (isDeleted) continue; // never project a deleted/draft item that never existed in dbo
                if (actorId.HasValue && studentMap.Any(m => m.ProjectId == sbProjectId && m.UserId == actorId && m.Role != "LEADER")
                    && await db.Set<SbWorkspaceSettings>().AsNoTracking()
                        .AnyAsync(s => s.ProjectId == sbProjectId && !s.MembersCanCreateTasks, ct))
                    throw ApiException.Forbidden("Dự án chỉ cho phép trưởng nhóm, giảng viên và doanh nghiệp tạo công việc.");
                var created = new SbProjectTask
                {
                    Id = item.Id,
                    ProjectId = sbProjectId,
                    Title = title,
                    Description = desc,
                    Status = sbStatus,
                    Priority = sbPriority,
                    DueAt = dueAt,
                    SortOrder = sortOrder,
                    Version = Guid.CreateVersion7(),
                    IsDeleted = false,
                    CreatedAt = now,
                    UpdatedAt = now,
                };
                db.Set<SbProjectTask>().Add(created);
                AddActivity(db, sbProjectId, "TASK_CREATED", actorId, new { taskId = item.Id, title }, now);
                realtimeEvents.Add((sbProjectId, new SbRealtimeEventPayload("TaskCreated", item.Id, ActorUserId: actorId)));
            }
            else
            {
                var moved = existing.Status != sbStatus;
                var deletedNow = !existing.IsDeleted && isDeleted;
                var modified = existing.Title != title
                    || existing.Description != desc
                    || existing.Status != sbStatus
                    || existing.Priority != sbPriority
                    || existing.DueAt != dueAt
                    || existing.SortOrder != sortOrder
                    || existing.IsDeleted != isDeleted;

                if (modified)
                {
                    existing.Title = title;
                    existing.Description = desc;
                    existing.Status = sbStatus;
                    existing.Priority = sbPriority;
                    existing.DueAt = dueAt;
                    existing.SortOrder = sortOrder;
                    existing.IsDeleted = isDeleted;
                    existing.Version = Guid.CreateVersion7();
                    existing.UpdatedAt = now;

                    if (deletedNow)
                    {
                        AddActivity(db, sbProjectId, "TASK_DELETED", actorId, new { taskId = item.Id, title }, now);
                        realtimeEvents.Add((sbProjectId, new SbRealtimeEventPayload("TaskDeleted", item.Id, ActorUserId: actorId)));
                    }
                    else if (moved)
                    {
                        AddActivity(db, sbProjectId, "TASK_MOVED", actorId, new { taskId = item.Id, status = sbStatus, sortOrder }, now);
                        realtimeEvents.Add((sbProjectId, new SbRealtimeEventPayload("TaskMoved", item.Id, ActorUserId: actorId)));
                    }
                    else
                    {
                        AddActivity(db, sbProjectId, "TASK_UPDATED", actorId, new { taskId = item.Id, title }, now);
                        realtimeEvents.Add((sbProjectId, new SbRealtimeEventPayload("TaskUpdated", item.Id, ActorUserId: actorId)));
                    }
                }
            }
        }

        // --- 2. WorkItemAssignee -> dbo.project_task_assignees + primary AssigneeStudentId ---
        var assigneeItemIds = assigneeEntries.Select(e => e.Entity.ItemId).Concat(changedTopItemIds).Distinct().ToList();
        foreach (var itemId in assigneeItemIds)
        {
            if (!itemLookup.TryGetValue(itemId, out var item)) continue;
            if (item.ParentId is not null) continue;
            if (!linkedProjects.TryGetValue(item.ProjectId, out var sbProjectId)) continue;

            // Skip items that neither exist in dbo nor are being added
            var sbTask = db.Set<SbProjectTask>().Local.FirstOrDefault(t => t.Id == itemId)
                ?? await db.Set<SbProjectTask>().FirstOrDefaultAsync(t => t.Id == itemId, ct);
            if (sbTask is null) continue;

            // Compute final assignee list from DB + ChangeTracker
            var dbAssignees = await db.Set<WorkItemAssignee>().AsNoTracking()
                .Where(a => a.ItemId == itemId)
                .OrderBy(a => a.CreatedAt)
                .ToListAsync(ct);

            var finalUsers = new List<(Guid UserId, DateTimeOffset CreatedAt)>(
                dbAssignees.Select(a => (a.UserId, a.CreatedAt)));

            foreach (var ae in assigneeEntries.Where(x => x.Entity.ItemId == itemId))
            {
                if (ae.State == EntityState.Deleted)
                    finalUsers.RemoveAll(u => u.UserId == ae.Entity.UserId);
                else if (ae.State == EntityState.Added && finalUsers.All(u => u.UserId != ae.Entity.UserId))
                    finalUsers.Add((ae.Entity.UserId, ae.Entity.CreatedAt == default ? now : ae.Entity.CreatedAt));
            }

            var desiredStudentIds = finalUsers
                .OrderBy(u => u.CreatedAt)
                .Select(u => studentIdByProjUser.TryGetValue((sbProjectId, u.UserId), out var sid) ? (Guid?)sid : null)
                .Where(sid => sid.HasValue)
                .Select(sid => sid!.Value)
                .Distinct()
                .ToList();

            var existingLinks = await db.Set<SbProjectTaskAssignee>()
                .Where(a => a.ProjectTaskId == itemId)
                .ToListAsync(ct);

            var assigneeChanged = false;
            foreach (var rem in existingLinks.Where(l => !desiredStudentIds.Contains(l.StudentId)))
            {
                db.Set<SbProjectTaskAssignee>().Remove(rem);
                assigneeChanged = true;
            }
            foreach (var sid in desiredStudentIds.Where(s => existingLinks.All(l => l.StudentId != s)))
            {
                db.Set<SbProjectTaskAssignee>().Add(new SbProjectTaskAssignee
                {
                    ProjectTaskId = itemId,
                    StudentId = sid,
                    AssignedAt = now,
                    AssignedByUserId = actorId,
                });
                assigneeChanged = true;
            }

            Guid? primaryStudentId = desiredStudentIds.Count > 0 ? desiredStudentIds[0] : null;
            if (sbTask.AssigneeStudentId != primaryStudentId)
            {
                sbTask.AssigneeStudentId = primaryStudentId;
                assigneeChanged = true;
            }

            if (assigneeChanged && assigneeEntries.Any(ae => ae.Entity.ItemId == itemId))
            {
                sbTask.Version = Guid.CreateVersion7();
                sbTask.UpdatedAt = now;
                AddActivity(db, sbProjectId, "TASK_ASSIGNED", actorId, new { taskId = itemId, assigneeStudentId = primaryStudentId, assigneeStudentIds = desiredStudentIds }, now);
                realtimeEvents.Add((sbProjectId, new SbRealtimeEventPayload("TaskUpdated", itemId, ActorUserId: actorId)));
            }
        }

        // --- 3. Comment -> dbo.task_comments (replies flattened onto parent task) ---
        foreach (var ce in commentEntries)
        {
            var c = ce.Entity;
            if (!itemLookup.TryGetValue(c.ItemId, out var item)) continue;
            var topTaskId = item.ParentId ?? item.Id;
            var topItem = item.ParentId is { } pid && itemLookup.TryGetValue(pid, out var p) ? p : item;
            if (!linkedProjects.TryGetValue(topItem.ProjectId, out var sbProjectId)) continue;

            var sbTaskExists = db.Set<SbProjectTask>().Local.Any(t => t.Id == topTaskId)
                || await db.Set<SbProjectTask>().AsNoTracking().AnyAsync(t => t.Id == topTaskId, ct);
            if (!sbTaskExists) continue;

            var existingComment = await db.Set<SbTaskComment>().FirstOrDefaultAsync(x => x.Id == c.Id, ct);
            var isDeleted = ce.State == EntityState.Deleted || c.DeletedAt is not null;

            if (isDeleted)
            {
                if (existingComment is not null)
                {
                    db.Set<SbTaskComment>().Remove(existingComment);
                    AddActivity(db, sbProjectId, "TASK_COMMENT_DELETED", actorId, new { taskId = topTaskId, commentId = c.Id }, now);
                    realtimeEvents.Add((sbProjectId, new SbRealtimeEventPayload("TaskCommentDeleted", topTaskId, CommentId: c.Id, ActorUserId: actorId)));
                }
            }
            else
            {
                var content = Truncate(c.BodyText, 4000) ?? "";
                if (string.IsNullOrWhiteSpace(content)) continue;
                if (existingComment is null)
                {
                    db.Set<SbTaskComment>().Add(new SbTaskComment
                    {
                        Id = c.Id,
                        ProjectTaskId = topTaskId,
                        AuthorUserId = c.AuthorId,
                        Content = content,
                        CreatedAt = c.CreatedAt == default ? now : c.CreatedAt,
                        UpdatedAt = now,
                    });
                    AddActivity(db, sbProjectId, "TASK_COMMENT_CREATED", actorId, new { taskId = topTaskId, commentId = c.Id }, now);
                    realtimeEvents.Add((sbProjectId, new SbRealtimeEventPayload("TaskCommentAdded", topTaskId, CommentId: c.Id, ActorUserId: actorId)));
                }
                else if (existingComment.Content != content)
                {
                    existingComment.Content = content;
                    existingComment.UpdatedAt = now;
                }
            }
        }

        return realtimeEvents.Count > 0 ? new PendingProjectionState(realtimeEvents) : null;
    }

    public async Task AfterCommitAsync(object? state, CancellationToken ct)
    {
        if (state is not PendingProjectionState pending || pending.RealtimeEvents.Count == 0) return;
        if (forwarded?.ProjectId is Guid projectId && pusher is not null)
        {
            try
            {
                // Do not suppress the same user's other tab: it did not initiate the edit.
                await pusher.PushToGroupAsync($"board-{projectId}", "board-changed", new { projectId }, ct);
            }
            catch (Exception ex)
            {
                log.LogWarning(ex, "Could not refresh TeamWorkspace board {ProjectId}", projectId);
            }
        }
        if (string.IsNullOrWhiteSpace(options.SkillBridge.BaseUrl) || string.IsNullOrWhiteSpace(options.ServiceKey)) return;

        var client = httpClientFactory.CreateClient(HttpClientName);
        foreach (var (sbProjectId, payload) in pending.RealtimeEvents)
        {
            try
            {
                using var req = new HttpRequestMessage(HttpMethod.Post, $"{options.SkillBridge.BaseUrl}/internal/v1/projects/{sbProjectId}/workspace-events")
                {
                    Content = JsonContent.Create(payload),
                };
                req.Headers.TryAddWithoutValidation("X-Service-Key", options.ServiceKey);
                using var resp = await client.SendAsync(req, ct);
                if (!resp.IsSuccessStatusCode)
                    log.LogWarning("SkillBridge realtime relay returned {Status} for project {ProjectId}", resp.StatusCode, sbProjectId);
            }
            catch (Exception ex)
            {
                log.LogWarning(ex, "SkillBridge realtime relay failed for project {ProjectId}", sbProjectId);
            }
        }
    }

    private static async Task ProjectChecklistItemAsync(
        TwDbContext db, WorkItem child, EntityState entryState, Guid parentId, Guid sbProjectId,
        Dictionary<Guid, WorkflowState> states, Guid? actorId, DateTimeOffset now,
        List<(Guid, SbRealtimeEventPayload)> realtimeEvents, CancellationToken ct)
    {
        var parent = db.Set<SbProjectTask>().Local.FirstOrDefault(t => t.Id == parentId)
            ?? await db.Set<SbProjectTask>().FirstOrDefaultAsync(t => t.Id == parentId, ct);
        if (parent is null || parent.ProjectId != sbProjectId) return;
        var priorEvents = realtimeEvents.Count;

        var existing = await db.Set<SbTaskChecklistItem>().FirstOrDefaultAsync(x => x.Id == child.Id, ct);
        var state = states.GetValueOrDefault(child.StateId);
        var isCompleted = state?.Group == StateGroup.Completed;
        var isDeleted = entryState == EntityState.Deleted || child.DeletedAt is not null || child.ArchivedAt is not null || child.IsDraft;
        var title = Truncate(child.Title, 300) ?? "Mục kiểm tra";
        var sortOrder = (int)Math.Clamp(Math.Round(child.SortOrder), int.MinValue, int.MaxValue);

        if (isDeleted)
        {
            if (existing is not null)
            {
                db.Set<SbTaskChecklistItem>().Remove(existing);
                AddActivity(db, sbProjectId, "TASK_CHECKLIST_DELETED", actorId, new { taskId = parentId, checklistItemId = child.Id }, now);
                realtimeEvents.Add((sbProjectId, new SbRealtimeEventPayload("ChecklistItemUpdated", parentId, ChecklistItemId: child.Id, ActorUserId: actorId)));
            }
        }
        else if (existing is null)
        {
            db.Set<SbTaskChecklistItem>().Add(new SbTaskChecklistItem
            {
                Id = child.Id,
                ProjectTaskId = parentId,
                Title = title,
                IsCompleted = isCompleted,
                SortOrder = sortOrder,
                CreatedAt = now,
                UpdatedAt = now,
            });
            AddActivity(db, sbProjectId, "TASK_CHECKLIST_CREATED", actorId, new { taskId = parentId, checklistItemId = child.Id, title }, now);
            realtimeEvents.Add((sbProjectId, new SbRealtimeEventPayload("ChecklistItemUpdated", parentId, ChecklistItemId: child.Id, ActorUserId: actorId)));
        }
        else if (existing.Title != title || existing.IsCompleted != isCompleted || existing.SortOrder != sortOrder)
        {
            existing.Title = title;
            existing.IsCompleted = isCompleted;
            existing.SortOrder = sortOrder;
            existing.UpdatedAt = now;
            AddActivity(db, sbProjectId, "TASK_CHECKLIST_UPDATED", actorId, new { taskId = parentId, checklistItemId = child.Id, isCompleted }, now);
            realtimeEvents.Add((sbProjectId, new SbRealtimeEventPayload("ChecklistItemUpdated", parentId, ChecklistItemId: child.Id, ActorUserId: actorId)));
        }
        if (realtimeEvents.Count != priorEvents)
        {
            parent.Version = Guid.CreateVersion7();
            parent.UpdatedAt = now;
        }
    }

    public static string MapStatus(WorkflowState? state)
    {
        if (state is null) return "BACKLOG";
        if (!string.IsNullOrWhiteSpace(state.SbStatus)) return state.SbStatus.ToUpperInvariant();
        return state.Group switch
        {
            StateGroup.Backlog => "BACKLOG",
            StateGroup.Unstarted => "TODO",
            StateGroup.Started => "IN_PROGRESS",
            StateGroup.Completed => "DONE",
            _ => "BACKLOG",
        };
    }

    public static string MapPriority(Priority p) => p switch
    {
        Priority.Urgent => "URGENT",
        Priority.High => "HIGH",
        Priority.Low => "LOW",
        _ => "MEDIUM",
    };

    public static Priority ReversePriority(string? sbPriority) => (sbPriority ?? "").ToUpperInvariant() switch
    {
        "URGENT" or "CRITICAL" => Priority.Urgent,
        "HIGH" => Priority.High,
        "LOW" => Priority.Low,
        _ => Priority.Medium,
    };

    public static DateTimeOffset? ToVietnamEndOfDayUtc(DateOnly? d) =>
        d is null ? null : new DateTimeOffset(d.Value.ToDateTime(new TimeOnly(23, 59, 59)), VietnamOffset).ToUniversalTime();

    public static DateOnly? FromUtcToVietnamDate(DateTimeOffset? dto) =>
        dto is null ? null : DateOnly.FromDateTime(dto.Value.ToOffset(VietnamOffset).DateTime);

    public static string? Truncate(string? value, int max) =>
        value is null ? null : value.Length <= max ? value : value[..max];

    public static void AddActivity(TwDbContext db, Guid sbProjectId, string eventType, Guid? actorUserId, object metadata, DateTimeOffset now)
    {
        db.Set<SbProjectActivity>().Add(new SbProjectActivity
        {
            Id = Guid.CreateVersion7(),
            ProjectId = sbProjectId,
            EventType = eventType,
            ActorUserId = actorUserId,
            MetadataJson = JsonSerializer.Serialize(metadata),
            CreatedAt = now,
            UpdatedAt = now,
        });
    }

    /// <summary>Reconciles all projected rows for all linked projects. Returns total number of drifted rows repaired.</summary>
    public static async Task<int> ReconcileAllWorkAsync(TwDbContext db, CancellationToken ct)
    {
        var projects = await db.Set<Project>().IgnoreQueryFilters().AsNoTracking()
            .Where(p => p.SbProjectId != null)
            .ToListAsync(ct);

        var repaired = 0;
        var now = DateTimeOffset.UtcNow;

        var prevSuppress = db.SuppressProjection;
        db.SuppressProjection = true;
        try
        {
            foreach (var proj in projects)
            {
                var sbProjectId = proj.SbProjectId!.Value;
                var states = await db.Set<WorkflowState>().IgnoreQueryFilters().AsNoTracking()
                    .Where(s => s.ProjectId == proj.Id)
                    .ToDictionaryAsync(s => s.Id, ct);

                var twItems = await db.Set<WorkItem>().IgnoreQueryFilters().AsNoTracking()
                    .Where(i => i.ProjectId == proj.Id)
                    .ToListAsync(ct);
                var topItems = twItems.Where(i => i.ParentId is null).ToList();
                var topIds = topItems.Select(i => i.Id).ToHashSet();
                var childItems = twItems.Where(i => i.ParentId is { } pid && topIds.Contains(pid)).ToList();

                var studentMap = await (
                    from pm in db.Set<SbProjectMember>().AsNoTracking()
                    join sp in db.Set<SbStudentProfile>().AsNoTracking() on pm.StudentId equals sp.Id
                    where pm.ProjectId == sbProjectId && pm.IsActive
                    select new { sp.UserId, StudentId = sp.Id }
                ).ToDictionaryAsync(x => x.UserId, x => x.StudentId, ct);

                var twAssignees = await db.Set<WorkItemAssignee>().AsNoTracking()
                    .Where(a => topIds.Contains(a.ItemId))
                    .OrderBy(a => a.CreatedAt)
                    .ToListAsync(ct);

                var existingTasks = await db.Set<SbProjectTask>()
                    .Where(t => t.ProjectId == sbProjectId)
                    .ToDictionaryAsync(t => t.Id, ct);
                var existingTaskAssignees = await db.Set<SbProjectTaskAssignee>()
                    .Where(a => existingTasks.Keys.Contains(a.ProjectTaskId) || topIds.Contains(a.ProjectTaskId))
                    .ToListAsync(ct);

                foreach (var item in topItems)
                {
                    var state = states.GetValueOrDefault(item.StateId);
                    var sbStatus = MapStatus(state);
                    var sbPriority = MapPriority(item.Priority);
                    var isDeleted = item.DeletedAt is not null || item.ArchivedAt is not null || item.IsDraft || state?.Group == StateGroup.Cancelled;
                    var dueAt = ToVietnamEndOfDayUtc(item.DueDate);
                    var title = Truncate(item.Title, 300) ?? "Công việc";
                    var desc = Truncate(string.IsNullOrWhiteSpace(item.DescriptionText) ? null : item.DescriptionText, 4000);
                    var sortOrder = (int)Math.Clamp(Math.Round(item.SortOrder), int.MinValue, int.MaxValue);

                    var desiredStudents = twAssignees
                        .Where(a => a.ItemId == item.Id && studentMap.ContainsKey(a.UserId))
                        .Select(a => studentMap[a.UserId])
                        .Distinct()
                        .ToList();
                    Guid? primaryStudent = desiredStudents.Count > 0 ? desiredStudents[0] : null;

                    if (!existingTasks.TryGetValue(item.Id, out var sbTask))
                    {
                        if (!isDeleted)
                        {
                            sbTask = new SbProjectTask
                            {
                                Id = item.Id, ProjectId = sbProjectId, Title = title, Description = desc,
                                Status = sbStatus, Priority = sbPriority, AssigneeStudentId = primaryStudent,
                                DueAt = dueAt, SortOrder = sortOrder, Version = Guid.CreateVersion7(),
                                IsDeleted = false, CreatedAt = item.CreatedAt == default ? now : item.CreatedAt, UpdatedAt = now,
                            };
                            db.Set<SbProjectTask>().Add(sbTask);
                            repaired++;
                        }
                    }
                    else if (sbTask.Title != title || sbTask.Description != desc || sbTask.Status != sbStatus
                        || sbTask.Priority != sbPriority || sbTask.AssigneeStudentId != primaryStudent
                        || sbTask.DueAt != dueAt || sbTask.SortOrder != sortOrder || sbTask.IsDeleted != isDeleted)
                    {
                        sbTask.Title = title; sbTask.Description = desc; sbTask.Status = sbStatus;
                        sbTask.Priority = sbPriority; sbTask.AssigneeStudentId = primaryStudent;
                        sbTask.DueAt = dueAt; sbTask.SortOrder = sortOrder; sbTask.IsDeleted = isDeleted;
                        sbTask.Version = Guid.CreateVersion7(); sbTask.UpdatedAt = now;
                        repaired++;
                    }

                    if (!isDeleted)
                    {
                        var curLinks = existingTaskAssignees.Where(a => a.ProjectTaskId == item.Id).ToList();
                        foreach (var rem in curLinks.Where(l => !desiredStudents.Contains(l.StudentId)))
                        {
                            db.Set<SbProjectTaskAssignee>().Remove(rem);
                            repaired++;
                        }
                        foreach (var sid in desiredStudents.Where(s => curLinks.All(l => l.StudentId != s)))
                        {
                            db.Set<SbProjectTaskAssignee>().Add(new SbProjectTaskAssignee
                            {
                                ProjectTaskId = item.Id, StudentId = sid, AssignedAt = now,
                            });
                            repaired++;
                        }
                    }
                }

                // Reconcile checklist items from direct children
                var sbTaskIds = topIds;
                var existingChecks = await db.Set<SbTaskChecklistItem>()
                    .Where(c => sbTaskIds.Contains(c.ProjectTaskId))
                    .ToDictionaryAsync(c => c.Id, ct);

                foreach (var ch in childItems)
                {
                    var state = states.GetValueOrDefault(ch.StateId);
                    var isCompleted = state?.Group == StateGroup.Completed;
                    var isDeleted = ch.DeletedAt is not null || ch.ArchivedAt is not null || ch.IsDraft;
                    var title = Truncate(ch.Title, 300) ?? "Mục kiểm tra";
                    var sortOrder = (int)Math.Clamp(Math.Round(ch.SortOrder), int.MinValue, int.MaxValue);

                    if (isDeleted)
                    {
                        if (existingChecks.TryGetValue(ch.Id, out var ec))
                        {
                            db.Set<SbTaskChecklistItem>().Remove(ec);
                            repaired++;
                        }
                    }
                    else if (!existingChecks.TryGetValue(ch.Id, out var ec))
                    {
                        db.Set<SbTaskChecklistItem>().Add(new SbTaskChecklistItem
                        {
                            Id = ch.Id, ProjectTaskId = ch.ParentId!.Value, Title = title,
                            IsCompleted = isCompleted, SortOrder = sortOrder, CreatedAt = now, UpdatedAt = now,
                        });
                        repaired++;
                    }
                    else if (ec.Title != title || ec.IsCompleted != isCompleted || ec.SortOrder != sortOrder)
                    {
                        ec.Title = title; ec.IsCompleted = isCompleted; ec.SortOrder = sortOrder; ec.UpdatedAt = now;
                        repaired++;
                    }
                }

                // Reconcile comments
                var twComments = await db.Set<Comment>().IgnoreQueryFilters().AsNoTracking()
                    .Where(c => topIds.Contains(c.ItemId) || childItems.Select(ch => ch.Id).Contains(c.ItemId))
                    .ToListAsync(ct);
                var existingComments = await db.Set<SbTaskComment>()
                    .Where(c => sbTaskIds.Contains(c.ProjectTaskId))
                    .ToDictionaryAsync(c => c.Id, ct);
                var childToParent = childItems.ToDictionary(c => c.Id, c => c.ParentId!.Value);

                foreach (var c in twComments)
                {
                    var targetTaskId = childToParent.TryGetValue(c.ItemId, out var pid) ? pid : c.ItemId;
                    if (c.DeletedAt is not null)
                    {
                        if (existingComments.TryGetValue(c.Id, out var ec))
                        {
                            db.Set<SbTaskComment>().Remove(ec);
                            repaired++;
                        }
                    }
                    else
                    {
                        var content = Truncate(c.BodyText, 4000) ?? "";
                        if (!existingComments.TryGetValue(c.Id, out var ec))
                        {
                            db.Set<SbTaskComment>().Add(new SbTaskComment
                            {
                                Id = c.Id, ProjectTaskId = targetTaskId, AuthorUserId = c.AuthorId,
                                Content = content, CreatedAt = c.CreatedAt == default ? now : c.CreatedAt, UpdatedAt = now,
                            });
                            repaired++;
                        }
                        else if (ec.Content != content)
                        {
                            ec.Content = content; ec.UpdatedAt = now;
                            repaired++;
                        }
                    }
                }
            }

            if (repaired > 0)
                await db.SaveChangesAsync(ct);
        }
        finally
        {
            db.SuppressProjection = prevSuppress;
        }

        return repaired;
    }
}

public sealed class SkillBridgeWorkReconcileWorker(
    IServiceScopeFactory scopeFactory,
    IntegrationOptions options,
    ILogger<SkillBridgeWorkReconcileWorker> log) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        if (!options.IsSkillBridge) return;
        try { await Task.Delay(TimeSpan.FromSeconds(20), stoppingToken); }
        catch (OperationCanceledException) { return; }

        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                using var scope = scopeFactory.CreateScope();
                var db = scope.ServiceProvider.GetRequiredService<TwDbContext>();
                var repaired = await SkillBridgeProjectionHook.ReconcileAllWorkAsync(db, stoppingToken);
                if (repaired > 0)
                    log.LogWarning("SkillBridge work reconciliation repaired {Count} drifted rows!", repaired);
            }
            catch (Exception ex)
            {
                log.LogError(ex, "SkillBridge work reconciliation failed");
            }

            try { await Task.Delay(TimeSpan.FromSeconds(options.WorkReconcileIntervalSeconds), stoppingToken); }
            catch (OperationCanceledException) { return; }
        }
    }
}
