using System.Data;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using TeamWorkspace.Modules.Identity;
using TeamWorkspace.Modules.Work;
using TeamWorkspace.Modules.Workspaces;
using TeamWorkspace.SharedKernel;

namespace TeamWorkspace.Modules.SkillBridgeLink;

public sealed record ReconcileSummary(int WorkspacesSynced, int ProjectsLinked, int ProjectsUpdated, int MembersSynced, int MilestonesSynced, int ImportedTasks);

/// <summary>
/// Reconciles SkillBridge companies, projects, memberships, and milestones into TeamWorkspace.
/// Idempotent and protected by SQL Server sp_getapplock so parallel instances do not create duplicates.
/// </summary>
public sealed class SkillBridgeReconciler(TwDbContext db, ILogger<SkillBridgeReconciler> log) : ISkillBridgeProjectSync
{
    private const string LockResource = "TeamWorkspace_SkillBridge_Reconcile";
    private static readonly string[] EligibleStatuses = ["IN_PROGRESS", "COMPLETED", "CANCELLED", "SUSPENDED"];

    private static ProjectKind MapSbProjectKind(string? raw) => (raw ?? "").Trim().ToUpperInvariant() switch
    {
        "IOT" => ProjectKind.Iot,
        "NETWORK" => ProjectKind.Network,
        _ => ProjectKind.Software,
    };

    public Task EnsureForUserAsync(Guid userId, CancellationToken ct) =>
        ReconcileAsync(onlyUserId: userId, ct);

    public async Task<ReconcileSummary> ReconcileAsync(Guid? onlyUserId = null, CancellationToken ct = default)
    {
        var conn = db.Database.GetDbConnection();
        var shouldClose = conn.State != ConnectionState.Open;
        if (shouldClose) await conn.OpenAsync(ct);

        var hasLock = false;
        try
        {
            using (var lockCmd = conn.CreateCommand())
            {
                lockCmd.CommandText = "DECLARE @r int; EXEC @r = sp_getapplock @Resource = @res, @LockMode = 'Exclusive', @LockOwner = 'Session', @LockTimeout = 5000; SELECT @r;";
                var p = lockCmd.CreateParameter(); p.ParameterName = "@res"; p.Value = LockResource;
                lockCmd.Parameters.Add(p);
                var result = Convert.ToInt32(await lockCmd.ExecuteScalarAsync(ct));
                if (result < 0)
                {
                    log.LogDebug("Skipping SkillBridge reconcile: applock unavailable ({Result})", result);
                    return new ReconcileSummary(0, 0, 0, 0, 0, 0);
                }
                hasLock = true;
            }

            return await ReconcileCoreAsync(onlyUserId, ct);
        }
        finally
        {
            if (hasLock)
            {
                try
                {
                    using var relCmd = conn.CreateCommand();
                    relCmd.CommandText = "EXEC sp_releaseapplock @Resource = @res, @LockOwner = 'Session';";
                    var p = relCmd.CreateParameter(); p.ParameterName = "@res"; p.Value = LockResource;
                    relCmd.Parameters.Add(p);
                    await relCmd.ExecuteNonQueryAsync(CancellationToken.None);
                }
                catch { }
            }
            if (shouldClose) await conn.CloseAsync();
        }
    }

    private async Task<ReconcileSummary> ReconcileCoreAsync(Guid? onlyUserId, CancellationToken ct)
    {
        var now = DateTimeOffset.UtcNow;
        var wsSynced = 0; var projLinked = 0; var projUpdated = 0; var memSynced = 0; var msSynced = 0; var importedTasks = 0;

        var projectsQuery = db.Set<SbProject>().AsNoTracking()
            .Where(p => EligibleStatuses.Contains(p.Status) && p.IsActive);

        if (onlyUserId is { } uid)
        {
            var studentProjectIds = db.Set<SbProjectMember>().AsNoTracking()
                .Join(db.Set<SbStudentProfile>().AsNoTracking(), pm => pm.StudentId, sp => sp.Id, (pm, sp) => new { pm, sp })
                .Where(x => x.sp.UserId == uid && x.pm.IsActive)
                .Select(x => x.pm.ProjectId);

            var lecturerProjectIds = db.Set<SbLecturerAssignment>().AsNoTracking()
                .Join(db.Set<SbLecturerProfile>().AsNoTracking(), la => la.LecturerId, lp => lp.Id, (la, lp) => new { la, lp })
                .Where(x => x.lp.UserId == uid && x.la.Status == "ACTIVE")
                .Select(x => x.la.ProjectId);

            var companyIds = db.Set<SbCompanyMember>().AsNoTracking()
                .Where(cm => cm.UserId == uid)
                .Select(cm => cm.CompanyId);

            projectsQuery = projectsQuery.Where(p =>
                studentProjectIds.Contains(p.Id)
                || lecturerProjectIds.Contains(p.Id)
                || companyIds.Contains(p.CompanyId));
        }

        var sbProjects = await projectsQuery.ToListAsync(ct);
        if (sbProjects.Count == 0)
            return new ReconcileSummary(0, 0, 0, 0, 0, 0);

        var companyIdsNeeded = sbProjects.Select(p => p.CompanyId).Distinct().ToList();
        var sbCompanies = await db.Set<SbCompany>().AsNoTracking()
            .Where(c => companyIdsNeeded.Contains(c.Id))
            .ToDictionaryAsync(c => c.Id, ct);

        var sbCompanyMembers = await db.Set<SbCompanyMember>().AsNoTracking()
            .Where(cm => companyIdsNeeded.Contains(cm.CompanyId))
            .ToListAsync(ct);

        var sbProjectIds = sbProjects.Select(p => p.Id).ToList();
        var sbProjectMembers = await (
            from pm in db.Set<SbProjectMember>().AsNoTracking()
            join sp in db.Set<SbStudentProfile>().AsNoTracking() on pm.StudentId equals sp.Id
            where sbProjectIds.Contains(pm.ProjectId)
            select new { pm.ProjectId, pm.StudentId, sp.UserId, pm.Role, pm.IsActive }
        ).ToListAsync(ct);

        var sbLecturerAssigns = await (
            from la in db.Set<SbLecturerAssignment>().AsNoTracking()
            join lp in db.Set<SbLecturerProfile>().AsNoTracking() on la.LecturerId equals lp.Id
            where sbProjectIds.Contains(la.ProjectId) && la.Status == "ACTIVE"
            select new { la.ProjectId, lp.UserId }
        ).ToListAsync(ct);

        var sbMilestones = await db.Set<SbProjectMilestone>().AsNoTracking()
            .Where(m => sbProjectIds.Contains(m.ProjectId))
            .ToListAsync(ct);

        // Ensure all referenced users exist in tw.Users
        var allUserIds = sbCompanyMembers.Select(c => c.UserId)
            .Concat(sbProjectMembers.Where(m => m.IsActive).Select(m => m.UserId))
            .Concat(sbLecturerAssigns.Select(l => l.UserId))
            .Distinct().ToList();

        var existingTwUserIds = await db.Set<User>().IgnoreQueryFilters().AsNoTracking()
            .Where(u => allUserIds.Contains(u.Id))
            .Select(u => u.Id)
            .ToListAsync(ct);

        var missingUserIds = allUserIds.Except(existingTwUserIds).ToList();
        if (missingUserIds.Count > 0)
        {
            var missingSbUsers = await db.Set<SbUser>().AsNoTracking()
                .Where(u => missingUserIds.Contains(u.Id))
                .ToListAsync(ct);
            foreach (var su in missingSbUsers)
                await SkillBridgeIdentitySync.UpsertUserProjectionAsync(db, su, ct);
        }

        // 1. Ensure 1 Workspace per Company (Decision A5)
        var twWorkspaces = await db.Set<Workspace>().IgnoreQueryFilters()
            .Where(w => w.SbCompanyId != null && companyIdsNeeded.Contains(w.SbCompanyId.Value))
            .ToDictionaryAsync(w => w.SbCompanyId!.Value, ct);

        foreach (var sbCo in sbCompanies.Values)
        {
            if (!twWorkspaces.TryGetValue(sbCo.Id, out var ws))
            {
                var ownerId = sbCompanyMembers.FirstOrDefault(cm => cm.CompanyId == sbCo.Id)?.UserId
                    ?? sbProjectMembers.FirstOrDefault(pm => sbProjects.Any(p => p.Id == pm.ProjectId && p.CompanyId == sbCo.Id))?.UserId
                    ?? Guid.Empty;
                if (ownerId == Guid.Empty) continue;

                var slug = await UniqueWorkspaceSlugAsync(sbCo.Slug, sbCo.Id, ct);
                ws = new Workspace
                {
                    Id = Guid.CreateVersion7(),
                    Name = sbCo.Name.Length > 200 ? sbCo.Name[..200] : sbCo.Name,
                    Slug = slug,
                    Description = sbCo.Description ?? "",
                    LogoUrl = sbCo.LogoUrl,
                    OwnerId = ownerId,
                    SbCompanyId = sbCo.Id,
                };
                db.Set<Workspace>().Add(ws);
                await db.SaveChangesAsync(ct);
                twWorkspaces[sbCo.Id] = ws;
                wsSynced++;
            }
            else if (ws.Name != sbCo.Name || ws.LogoUrl != sbCo.LogoUrl || ws.DeletedAt is not null)
            {
                ws.Name = sbCo.Name.Length > 200 ? sbCo.Name[..200] : sbCo.Name;
                ws.LogoUrl = sbCo.LogoUrl;
                ws.DeletedAt = null;
                await db.SaveChangesAsync(ct);
                wsSynced++;
            }
        }

        // 2. Ensure 1 Private Project per eligible SbProject
        foreach (var sbProj in sbProjects)
        {
            if (!twWorkspaces.TryGetValue(sbProj.CompanyId, out var ws)) continue;

            var existingProj = await db.Set<Project>().IgnoreQueryFilters()
                .FirstOrDefaultAsync(p => p.SbProjectId == sbProj.Id, ct);

            var shouldArchive = sbProj.Status is "COMPLETED" or "CANCELLED" or "SUSPENDED";
            var linkStatus = shouldArchive ? "ARCHIVED" : "ACTIVE";

            if (existingProj is null)
            {
                // Only auto-create links for IN_PROGRESS projects (don't retroactively create brand new projects for old cancelled ones)
                if (sbProj.Status != "IN_PROGRESS") continue;

                await using var tx = await db.Database.BeginTransactionAsync(ct);
                var prevSuppress = db.SuppressProjection;
                db.SuppressProjection = true;
                try
                {
                    var key = await UniqueProjectKeyAsync(ws.Id, sbProj.Code, ct);
                    var mappedKind = MapSbProjectKind(sbProj.Kind);
                    var proj = new Project
                    {
                        Id = Guid.CreateVersion7(),
                        WorkspaceId = ws.Id,
                        Name = sbProj.Title.Length > 200 ? sbProj.Title[..200] : sbProj.Title,
                        Key = key,
                        Description = sbProj.Summary ?? "",
                        Icon = mappedKind switch { ProjectKind.Network => "server", ProjectKind.Iot => "chip", _ => "folder" },
                        Kind = mappedKind,
                        Network = ProjectNetwork.Private,
                        SbProjectId = sbProj.Id,
                        ArchivedAt = shouldArchive ? now : null,
                    };
                    db.Set<Project>().Add(proj);

                    // Create 5 standard WorkflowStates mapped 1:1 to SkillBridge statuses
                    var states = CreateDefaultStates(proj.Id, ws.Id);
                    db.Set<WorkflowState>().AddRange(states);
                    await db.SaveChangesAsync(ct);

                    // Import existing tasks/assignees/checklist/comments inside the same transaction
                    var imported = await ImportExistingTasksAsync(proj, sbProj.Id, states, now, ct);
                    importedTasks += imported;

                    // Create dbo.workspace_links ONLY after project + states + import succeed
                    var existingLink = await db.Set<SbWorkspaceLink>().FirstOrDefaultAsync(l => l.ProjectId == sbProj.Id, ct);
                    if (existingLink is null)
                    {
                        db.Set<SbWorkspaceLink>().Add(new SbWorkspaceLink
                        {
                            ProjectId = sbProj.Id,
                            TwWorkspaceSlug = ws.Slug,
                            TwProjectId = proj.Id,
                            LinkedAt = now,
                            Status = linkStatus,
                        });
                    }
                    else
                    {
                        existingLink.TwWorkspaceSlug = ws.Slug;
                        existingLink.TwProjectId = proj.Id;
                        existingLink.Status = linkStatus;
                    }

                    await db.SaveChangesAsync(ct);
                    await tx.CommitAsync(ct);

                    existingProj = proj;
                    projLinked++;
                }
                catch
                {
                    await tx.RollbackAsync(ct);
                    throw;
                }
                finally
                {
                    db.SuppressProjection = prevSuppress;
                }
            }
            else
            {
                var changed = false;
                var newName = sbProj.Title.Length > 200 ? sbProj.Title[..200] : sbProj.Title;
                var mappedKind = MapSbProjectKind(sbProj.Kind);
                if (existingProj.Name != newName) { existingProj.Name = newName; changed = true; }
                if (existingProj.Kind != mappedKind)
                {
                    existingProj.Kind = mappedKind;
                    existingProj.Icon = mappedKind switch { ProjectKind.Network => "server", ProjectKind.Iot => "chip", _ => existingProj.Icon };
                    changed = true;
                }
                if (existingProj.Network != ProjectNetwork.Private) { existingProj.Network = ProjectNetwork.Private; changed = true; }
                if (shouldArchive && existingProj.ArchivedAt is null) { existingProj.ArchivedAt = now; changed = true; }
                if (!shouldArchive && existingProj.ArchivedAt is not null) { existingProj.ArchivedAt = null; changed = true; }
                if (existingProj.DeletedAt is not null) { existingProj.DeletedAt = null; changed = true; }

                var link = await db.Set<SbWorkspaceLink>().FirstOrDefaultAsync(l => l.ProjectId == sbProj.Id, ct);
                if (link is null)
                {
                    db.Set<SbWorkspaceLink>().Add(new SbWorkspaceLink
                    {
                        ProjectId = sbProj.Id, TwWorkspaceSlug = ws.Slug, TwProjectId = existingProj.Id, LinkedAt = now, Status = linkStatus,
                    });
                    changed = true;
                }
                else if (link.Status != linkStatus || link.TwWorkspaceSlug != ws.Slug || link.TwProjectId != existingProj.Id)
                {
                    link.Status = linkStatus; link.TwWorkspaceSlug = ws.Slug; link.TwProjectId = existingProj.Id;
                    changed = true;
                }

                if (changed)
                {
                    await db.SaveChangesAsync(ct);
                    projUpdated++;
                }
            }

            // 3. Reconcile Memberships for this workspace & project (Decisions A3 & A5)
            // - Company members: Workspace Admin + Project Member
            // - Student LEADER: Workspace Guest + Project Lead
            // - Student member: Workspace Guest + Project Member
            // - Lecturer (ACTIVE assignment): Workspace Guest + Project Member (Decision A3)
            var desiredWsRoles = new Dictionary<Guid, WsRole>();
            var desiredProjRoles = new Dictionary<Guid, ProjectRole>();

            foreach (var cm in sbCompanyMembers.Where(c => c.CompanyId == sbProj.CompanyId))
            {
                desiredWsRoles[cm.UserId] = WsRole.Admin;
                desiredProjRoles[cm.UserId] = ProjectRole.Member;
            }
            foreach (var la in sbLecturerAssigns.Where(l => l.ProjectId == sbProj.Id))
            {
                if (!desiredWsRoles.ContainsKey(la.UserId)) desiredWsRoles[la.UserId] = WsRole.Guest;
                if (!desiredProjRoles.ContainsKey(la.UserId)) desiredProjRoles[la.UserId] = ProjectRole.Member;
            }
            foreach (var pm in sbProjectMembers.Where(m => m.ProjectId == sbProj.Id && m.IsActive))
            {
                if (!desiredWsRoles.ContainsKey(pm.UserId)) desiredWsRoles[pm.UserId] = WsRole.Guest;
                desiredProjRoles[pm.UserId] = string.Equals(pm.Role, "LEADER", StringComparison.OrdinalIgnoreCase)
                    ? ProjectRole.Lead
                    : ProjectRole.Member;
            }

            // Ensure WorkspaceMembers exist with at least the required role
            var curWsMembers = await db.Set<WorkspaceMember>().IgnoreQueryFilters()
                .Where(m => m.WorkspaceId == ws.Id)
                .ToListAsync(ct);

            foreach (var (userId, role) in desiredWsRoles)
            {
                var cur = curWsMembers.FirstOrDefault(m => m.UserId == userId);
                if (cur is null)
                {
                    db.Set<WorkspaceMember>().Add(new WorkspaceMember { Id = Guid.CreateVersion7(), WorkspaceId = ws.Id, UserId = userId, Role = role });
                    memSynced++;
                }
                else if (cur.DeletedAt is not null || (role > cur.Role && cur.Role != WsRole.Owner))
                {
                    cur.DeletedAt = null;
                    if (cur.Role != WsRole.Owner && role > cur.Role) cur.Role = role;
                    memSynced++;
                }
            }

            // Reconcile ProjectMembers (exact match: remove deactivated/unassigned users & unassign their tasks!)
            var curProjMembers = await db.Set<ProjectMember>().IgnoreQueryFilters()
                .Where(m => m.ProjectId == existingProj.Id)
                .ToListAsync(ct);

            var removedUserIds = new List<Guid>();
            foreach (var cur in curProjMembers)
            {
                if (!desiredProjRoles.TryGetValue(cur.UserId, out var role))
                {
                    if (cur.DeletedAt is null)
                    {
                        cur.DeletedAt = now;
                        removedUserIds.Add(cur.UserId);
                        memSynced++;
                    }
                }
                else if (cur.DeletedAt is not null || cur.Role != role)
                {
                    cur.DeletedAt = null;
                    cur.Role = role;
                    memSynced++;
                }
            }
            foreach (var (userId, role) in desiredProjRoles.Where(kv => curProjMembers.All(m => m.UserId != kv.Key)))
            {
                db.Set<ProjectMember>().Add(new ProjectMember { Id = Guid.CreateVersion7(), ProjectId = existingProj.Id, WorkspaceId = ws.Id, UserId = userId, Role = role });
                memSynced++;
            }

            // Unassign tasks belonging to removed project members (per plan 4.3)
            if (removedUserIds.Count > 0)
            {
                var projItemIds = await db.Set<WorkItem>().IgnoreQueryFilters().AsNoTracking()
                    .Where(i => i.ProjectId == existingProj.Id)
                    .Select(i => i.Id)
                    .ToListAsync(ct);
                var staleAssignees = await db.Set<WorkItemAssignee>()
                    .Where(a => projItemIds.Contains(a.ItemId) && removedUserIds.Contains(a.UserId))
                    .ToListAsync(ct);
                if (staleAssignees.Count > 0)
                    db.Set<WorkItemAssignee>().RemoveRange(staleAssignees);
            }

            // 4. Mirror project_milestones -> tw.Milestones (read-only mirror with SbStatus)
            var curMilestones = await db.Set<Milestone>().IgnoreQueryFilters()
                .Where(m => m.ProjectId == existingProj.Id)
                .ToDictionaryAsync(m => m.Id, ct);

            var targetSbMs = sbMilestones.Where(m => m.ProjectId == sbProj.Id).ToList();
            var targetMsIds = targetSbMs.Select(m => m.Id).ToHashSet();

            foreach (var sm in targetSbMs)
            {
                var due = SkillBridgeProjectionHook.FromUtcToVietnamDate(sm.DueAt);
                if (!curMilestones.TryGetValue(sm.Id, out var tm))
                {
                    db.Set<Milestone>().Add(new Milestone
                    {
                        Id = sm.Id, ProjectId = existingProj.Id, WorkspaceId = ws.Id,
                        Name = sm.Title, Description = sm.Description ?? "", DueDate = due,
                        Position = sm.Sequence, SbStatus = sm.Status,
                    });
                    msSynced++;
                }
                else if (tm.Name != sm.Title || tm.DueDate != due || tm.Position != sm.Sequence || tm.SbStatus != sm.Status || tm.DeletedAt is not null)
                {
                    tm.Name = sm.Title; tm.Description = sm.Description ?? ""; tm.DueDate = due;
                    tm.Position = sm.Sequence; tm.SbStatus = sm.Status; tm.DeletedAt = null;
                    msSynced++;
                }
            }
            foreach (var old in curMilestones.Values.Where(m => m.SbStatus is not null && !targetMsIds.Contains(m.Id) && m.DeletedAt is null))
            {
                old.DeletedAt = now;
                msSynced++;
            }

            await db.SaveChangesAsync(ct);
        }

        return new ReconcileSummary(wsSynced, projLinked, projUpdated, memSynced, msSynced, importedTasks);
    }

    private async Task<int> ImportExistingTasksAsync(Project proj, Guid sbProjectId, List<WorkflowState> states, DateTimeOffset now, CancellationToken ct)
    {
        var sbTasks = await db.Set<SbProjectTask>().AsNoTracking()
            .Where(t => t.ProjectId == sbProjectId && !t.IsDeleted)
            .OrderBy(t => t.CreatedAt)
            .ToListAsync(ct);

        if (sbTasks.Count == 0) return 0;

        var stateByStatus = states.ToDictionary(s => s.SbStatus!, s => s.Id, StringComparer.OrdinalIgnoreCase);
        var defaultStateId = states[0].Id;

        var taskIds = sbTasks.Select(t => t.Id).ToList();
        var sbTaskAssignees = await db.Set<SbProjectTaskAssignee>().AsNoTracking()
            .Where(a => taskIds.Contains(a.ProjectTaskId))
            .ToListAsync(ct);
        var sbChecklists = await db.Set<SbTaskChecklistItem>().AsNoTracking()
            .Where(c => taskIds.Contains(c.ProjectTaskId))
            .OrderBy(c => c.SortOrder)
            .ToListAsync(ct);
        var sbComments = await db.Set<SbTaskComment>().AsNoTracking()
            .Where(c => taskIds.Contains(c.ProjectTaskId))
            .OrderBy(c => c.CreatedAt)
            .ToListAsync(ct);

        var studentIds = sbTasks.Where(t => t.AssigneeStudentId.HasValue).Select(t => t.AssigneeStudentId!.Value)
            .Concat(sbTaskAssignees.Select(a => a.StudentId))
            .Distinct().ToList();
        var userByStudent = await db.Set<SbStudentProfile>().AsNoTracking()
            .Where(sp => studentIds.Contains(sp.Id))
            .ToDictionaryAsync(sp => sp.Id, sp => sp.UserId, ct);

        var seq = 0;
        var doneStateId = stateByStatus["DONE"];
        var todoStateId = stateByStatus["TODO"];

        foreach (var t in sbTasks)
        {
            seq++;
            var stateId = stateByStatus.TryGetValue(t.Status, out var sid) ? sid : defaultStateId;
            var item = new WorkItem
            {
                Id = t.Id,
                ProjectId = proj.Id,
                WorkspaceId = proj.WorkspaceId,
                Sequence = seq,
                Title = t.Title,
                DescriptionHtml = string.IsNullOrWhiteSpace(t.Description) ? "" : $"<p>{System.Net.WebUtility.HtmlEncode(t.Description)}</p>",
                DescriptionText = t.Description ?? "",
                StateId = stateId,
                Priority = SkillBridgeProjectionHook.ReversePriority(t.Priority),
                DueDate = SkillBridgeProjectionHook.FromUtcToVietnamDate(t.DueAt),
                SortOrder = t.SortOrder,
                CompletedAt = string.Equals(t.Status, "DONE", StringComparison.OrdinalIgnoreCase) ? now : null,
                UpdatedAt = now,
            };
            db.Set<WorkItem>().Add(item);

            // Multi-assignee import + fallback to single AssigneeStudentId (and backfill project_task_assignees if missing)
            var existingSbAssignees = sbTaskAssignees.Where(a => a.ProjectTaskId == t.Id).ToList();
            var assignedUsers = existingSbAssignees
                .Select(a => userByStudent.TryGetValue(a.StudentId, out var u) ? (Guid?)u : null)
                .Where(u => u.HasValue).Select(u => u!.Value).Distinct().ToList();
            if (assignedUsers.Count == 0 && t.AssigneeStudentId is { } legacySid && userByStudent.TryGetValue(legacySid, out var legacyUid))
            {
                assignedUsers.Add(legacyUid);
                if (existingSbAssignees.All(a => a.StudentId != legacySid))
                {
                    db.Set<SbProjectTaskAssignee>().Add(new SbProjectTaskAssignee
                    {
                        ProjectTaskId = t.Id,
                        StudentId = legacySid,
                        AssignedAt = now,
                    });
                }
            }

            foreach (var uid in assignedUsers)
                db.Set<WorkItemAssignee>().Add(new WorkItemAssignee { Id = Guid.CreateVersion7(), ItemId = item.Id, UserId = uid });

            // Checklist items -> child WorkItems
            foreach (var ch in sbChecklists.Where(c => c.ProjectTaskId == t.Id))
            {
                seq++;
                db.Set<WorkItem>().Add(new WorkItem
                {
                    Id = ch.Id,
                    ProjectId = proj.Id,
                    WorkspaceId = proj.WorkspaceId,
                    Sequence = seq,
                    Title = ch.Title,
                    StateId = ch.IsCompleted ? doneStateId : todoStateId,
                    ParentId = item.Id,
                    SortOrder = ch.SortOrder,
                    CompletedAt = ch.IsCompleted ? now : null,
                    UpdatedAt = now,
                });
            }

            // Comments
            foreach (var cm in sbComments.Where(c => c.ProjectTaskId == t.Id))
            {
                db.Set<Comment>().Add(new Comment
                {
                    Id = cm.Id,
                    ItemId = item.Id,
                    AuthorId = cm.AuthorUserId,
                    BodyHtml = $"<p>{System.Net.WebUtility.HtmlEncode(cm.Content)}</p>",
                    BodyText = cm.Content,
                    CreatedAt = cm.CreatedAt == default ? now : cm.CreatedAt,
                });
            }
        }

        await db.SaveChangesAsync(ct);

        // Verify imported count matches source tasks
        var importedCount = await db.Set<WorkItem>().AsNoTracking()
            .CountAsync(i => i.ProjectId == proj.Id && i.ParentId == null, ct);
        if (importedCount != sbTasks.Count)
            throw new InvalidOperationException($"Initial import count mismatch for SkillBridge project {sbProjectId}: expected {sbTasks.Count}, imported {importedCount}.");

        return importedCount;
    }

    private static List<WorkflowState> CreateDefaultStates(Guid projectId, Guid workspaceId) =>
    [
        new() { Id = Guid.CreateVersion7(), ProjectId = projectId, WorkspaceId = workspaceId, Name = "Tồn đọng", Color = "#8a8f98", Group = StateGroup.Backlog, Position = 0, IsDefault = true, SbStatus = "BACKLOG" },
        new() { Id = Guid.CreateVersion7(), ProjectId = projectId, WorkspaceId = workspaceId, Name = "Cần làm", Color = "#46505c", Group = StateGroup.Unstarted, Position = 1, SbStatus = "TODO" },
        new() { Id = Guid.CreateVersion7(), ProjectId = projectId, WorkspaceId = workspaceId, Name = "Đang làm", Color = "#d97706", Group = StateGroup.Started, Position = 2, SbStatus = "IN_PROGRESS" },
        new() { Id = Guid.CreateVersion7(), ProjectId = projectId, WorkspaceId = workspaceId, Name = "Chờ duyệt", Color = "#2563eb", Group = StateGroup.Started, Position = 3, SbStatus = "REVIEW" },
        new() { Id = Guid.CreateVersion7(), ProjectId = projectId, WorkspaceId = workspaceId, Name = "Hoàn thành", Color = "#16a34a", Group = StateGroup.Completed, Position = 4, SbStatus = "DONE" },
    ];

    private async Task<string> UniqueWorkspaceSlugAsync(string baseSlug, Guid companyId, CancellationToken ct)
    {
        var raw = string.IsNullOrWhiteSpace(baseSlug) ? $"sb-{companyId.ToString("N")[..8]}" : baseSlug.ToLowerInvariant();
        if (raw.Length > 48) raw = raw[..48];
        var candidate = raw;
        var i = 1;
        while (await db.Set<Workspace>().IgnoreQueryFilters().AnyAsync(w => w.Slug == candidate, ct))
        {
            i++;
            candidate = $"{raw}-{i}";
        }
        return candidate;
    }

    private async Task<string> UniqueProjectKeyAsync(Guid workspaceId, string code, CancellationToken ct)
    {
        var clean = new string((code ?? "SB").ToUpperInvariant().Where(char.IsLetterOrDigit).ToArray());
        if (clean.Length < 2) clean = "SB";
        if (clean.Length > 10) clean = clean[..10];
        var candidate = clean;
        var i = 1;
        while (await db.Set<Project>().IgnoreQueryFilters().AnyAsync(p => p.WorkspaceId == workspaceId && p.Key == candidate, ct))
        {
            i++;
            candidate = $"{clean[..Math.Min(clean.Length, 8)]}{i}";
        }
        return candidate;
    }
}

public sealed class SkillBridgeMemberReconcileWorker(
    IServiceScopeFactory scopeFactory,
    IntegrationOptions options,
    ILogger<SkillBridgeMemberReconcileWorker> log) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        if (!options.IsSkillBridge) return;
        try { await Task.Delay(TimeSpan.FromSeconds(5), stoppingToken); }
        catch (OperationCanceledException) { return; }

        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                using var scope = scopeFactory.CreateScope();
                var reconciler = scope.ServiceProvider.GetRequiredService<SkillBridgeReconciler>();
                var summary = await reconciler.ReconcileAsync(onlyUserId: null, stoppingToken);
                if (summary.ProjectsLinked > 0 || summary.MembersSynced > 0 || summary.ImportedTasks > 0)
                    log.LogInformation("SkillBridge reconcile: ws={Ws} linked={Linked} updated={Updated} members={Members} ms={Ms} imported={Imported}",
                        summary.WorkspacesSynced, summary.ProjectsLinked, summary.ProjectsUpdated, summary.MembersSynced, summary.MilestonesSynced, summary.ImportedTasks);
            }
            catch (Exception ex)
            {
                log.LogError(ex, "SkillBridge member reconcile failed");
            }

            try { await Task.Delay(TimeSpan.FromSeconds(options.ReconcileIntervalSeconds), stoppingToken); }
            catch (OperationCanceledException) { return; }
        }
    }
}
