using System.Collections.Concurrent;
using System.Security.Cryptography;
using System.Text;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using TeamWorkspace.Modules.Identity;
using TeamWorkspace.Modules.Work;
using TeamWorkspace.Modules.Workspaces;
using TeamWorkspace.SharedKernel;

namespace TeamWorkspace.Modules.SkillBridgeLink;

public sealed record InternalCreateTaskRequest(
    Guid ActorUserId,
    string Title,
    string? Description,
    string Priority,
    DateTimeOffset? DueAt,
    string Status = "BACKLOG",
    Guid? AssigneeStudentId = null,
    IReadOnlyList<Guid>? AssigneeStudentIds = null);

public sealed record InternalUpdateTaskRequest(
    Guid ActorUserId,
    string Title,
    string? Description,
    string Priority,
    DateTimeOffset? DueAt,
    Guid ExpectedVersion);

public sealed record InternalMoveTaskRequest(
    Guid ActorUserId,
    string Status,
    int SortOrder,
    Guid ExpectedVersion);

public sealed record InternalAssignTaskRequest(
    Guid ActorUserId,
    Guid? StudentId,
    IReadOnlyList<Guid>? StudentIds,
    Guid ExpectedVersion);

public sealed record InternalIotShareRequest(bool Enable);
public sealed record InternalIotShareResponse(string? ShareToken, bool Has3DModel);

public sealed record InternalDeleteTaskRequest(Guid ActorUserId, Guid ExpectedVersion);
public sealed record InternalCreateCommentRequest(Guid ActorUserId, string Content);
public sealed record InternalCreateChecklistRequest(Guid ActorUserId, string Title, Guid ExpectedVersion);
public sealed record InternalUpdateChecklistRequest(Guid ActorUserId, string Title, bool IsCompleted, Guid ExpectedVersion);
public sealed record InternalTaskIdResult(Guid TaskId, Guid Version);
public sealed record InternalItemIdResult(Guid Id);
public sealed record InternalCreateSsoTicketRequest(
    Guid UserId,
    string AccessToken,
    string RefreshToken,
    Guid? SessionId,
    string? RedirectPath);
public sealed record InternalCreateSsoTicketResult(string Code);
public sealed record SsoExchangeRequest(string Code);
public sealed record SsoExchangeResult(
    string AccessToken,
    string RefreshToken,
    Guid? SessionId,
    string RedirectPath);

internal sealed record StoredSsoTicket(
    Guid UserId,
    string AccessToken,
    string RefreshToken,
    Guid? SessionId,
    string RedirectPath,
    DateTimeOffset ExpiresAt);

internal static class SsoTicketStore
{
    private const int MaxEntries = 10_000;
    private static readonly ConcurrentDictionary<string, StoredSsoTicket> Tickets = new();

    public static string SanitizeRedirectPath(string? raw)
    {
        if (string.IsNullOrWhiteSpace(raw)) return "/";
        var trimmed = raw.Trim();
        if (!trimmed.StartsWith('/') || trimmed.StartsWith("//", StringComparison.Ordinal)) return "/";
        if (trimmed.Contains('\\') || trimmed.Contains('\r') || trimmed.Contains('\n')) return "/";
        return trimmed;
    }

    public static string Issue(Guid userId, string accessToken, string refreshToken, Guid? sessionId, string? redirectPath)
    {
        var now = DateTimeOffset.UtcNow;
        if (Tickets.Count >= MaxEntries)
        {
            foreach (var kv in Tickets)
            {
                if (kv.Value.ExpiresAt <= now) Tickets.TryRemove(kv.Key, out _);
            }
        }

        var code = Convert.ToBase64String(RandomNumberGenerator.GetBytes(32))
            .Replace('+', '-')
            .Replace('/', '_')
            .TrimEnd('=');

        Tickets[code] = new StoredSsoTicket(
            userId,
            accessToken,
            refreshToken,
            sessionId,
            SanitizeRedirectPath(redirectPath),
            now.AddSeconds(60));
        return code;
    }

    public static StoredSsoTicket? Consume(string? code)
    {
        if (string.IsNullOrWhiteSpace(code)) return null;
        if (!Tickets.TryRemove(code.Trim(), out var ticket)) return null;
        return ticket.ExpiresAt >= DateTimeOffset.UtcNow ? ticket : null;
    }
}

// Set only after service authentication and project membership checks.
public sealed class ForwardedWorkContext
{
    public Guid? ActorId { get; internal set; }
    public Guid? ProjectId { get; internal set; }
}

public sealed class SkillBridgeLinkModule : IModule
{
    public string Name => "SkillBridgeLink";

    public void ConfigureServices(IServiceCollection services, IConfiguration config)
    {
        var opts = IntegrationOptions.FromConfiguration(config);
        services.AddSingleton(opts);
        services.AddMemoryCache();

        if (!opts.IsSkillBridge) return;

        services.AddHttpClient(SkillBridgeProjectionHook.HttpClientName, client =>
        {
            client.Timeout = TimeSpan.FromSeconds(5);
        });
        services.AddScoped<ISkillBridgeIdentitySync, SkillBridgeIdentitySync>();
        services.AddScoped<SkillBridgeReconciler>();
        services.AddScoped<ISkillBridgeProjectSync>(sp => sp.GetRequiredService<SkillBridgeReconciler>());
        services.AddScoped<ForwardedWorkContext>();
        services.AddScoped<IWorkProjectionHook, SkillBridgeProjectionHook>();
        services.AddHostedService<SkillBridgeMemberReconcileWorker>();
        services.AddHostedService<SkillBridgeWorkReconcileWorker>();
    }

    public void ConfigureModel(ModelBuilder model)
    {
        // All dbo SkillBridge entities are excluded from TeamWorkspace migrations.
        model.Entity<SbUser>(e => { e.ToTable("users", "dbo", t => t.ExcludeFromMigrations()); e.HasKey(x => x.Id); });
        model.Entity<SbRole>(e => { e.ToTable("roles", "dbo", t => t.ExcludeFromMigrations()); e.HasKey(x => x.Id); });
        model.Entity<SbUserRole>(e => { e.ToTable("user_roles", "dbo", t => t.ExcludeFromMigrations()); e.HasKey(x => new { x.UserId, x.RoleId }); });
        model.Entity<SbStudentProfile>(e => { e.ToTable("student_profiles", "dbo", t => t.ExcludeFromMigrations()); e.HasKey(x => x.Id); });
        model.Entity<SbLecturerProfile>(e => { e.ToTable("lecturer_profiles", "dbo", t => t.ExcludeFromMigrations()); e.HasKey(x => x.Id); });
        model.Entity<SbLecturerAssignment>(e => { e.ToTable("lecturer_assignments", "dbo", t => t.ExcludeFromMigrations()); e.HasKey(x => x.Id); });
        model.Entity<SbCompany>(e => { e.ToTable("companies", "dbo", t => t.ExcludeFromMigrations()); e.HasKey(x => x.Id); });
        model.Entity<SbCompanyMember>(e => { e.ToTable("company_members", "dbo", t => t.ExcludeFromMigrations()); e.HasKey(x => new { x.CompanyId, x.UserId }); });
        model.Entity<SbProject>(e => { e.ToTable("projects", "dbo", t => t.ExcludeFromMigrations()); e.HasKey(x => x.Id); });
        model.Entity<SbProjectMember>(e => { e.ToTable("project_members", "dbo", t => t.ExcludeFromMigrations()); e.HasKey(x => x.Id); });
        model.Entity<SbProjectMilestone>(e => { e.ToTable("project_milestones", "dbo", t => t.ExcludeFromMigrations()); e.HasKey(x => x.Id); });
        model.Entity<SbWorkspaceSettings>(e => { e.ToTable("workspace_settings", "dbo", t => t.ExcludeFromMigrations()); e.HasKey(x => x.Id); });

        model.Entity<SbProjectTask>(e =>
        {
            e.ToTable("project_tasks", "dbo", t => t.ExcludeFromMigrations());
            e.HasKey(x => x.Id);
            e.Property(x => x.Version).IsConcurrencyToken();
        });
        model.Entity<SbProjectTaskAssignee>(e =>
        {
            e.ToTable("project_task_assignees", "dbo", t => t.ExcludeFromMigrations());
            e.HasKey(x => new { x.ProjectTaskId, x.StudentId });
            e.HasOne<SbProjectTask>().WithMany().HasForeignKey(x => x.ProjectTaskId);
        });
        model.Entity<SbTaskComment>(e =>
        {
            e.ToTable("task_comments", "dbo", t => t.ExcludeFromMigrations());
            e.HasKey(x => x.Id);
            e.HasOne<SbProjectTask>().WithMany().HasForeignKey(x => x.ProjectTaskId);
        });
        model.Entity<SbTaskChecklistItem>(e =>
        {
            e.ToTable("task_checklist_items", "dbo", t => t.ExcludeFromMigrations());
            e.HasKey(x => x.Id);
            e.HasOne<SbProjectTask>().WithMany().HasForeignKey(x => x.ProjectTaskId);
        });
        model.Entity<SbProjectActivity>(e => { e.ToTable("project_activities", "dbo", t => t.ExcludeFromMigrations()); e.HasKey(x => x.Id); });
        model.Entity<SbWorkspaceLink>(e => { e.ToTable("workspace_links", "dbo", t => t.ExcludeFromMigrations()); e.HasKey(x => x.ProjectId); });
    }

    public void MapEndpoints(IEndpointRouteBuilder root)
    {
        var opts = root.ServiceProvider.GetService<IntegrationOptions>() ?? new IntegrationOptions();
        if (!opts.IsSkillBridge) return;

        // Public-to-authenticated endpoint: SkillBridge card for linked project overview
        root.MapGet("/api/v1/workspaces/{slug}/projects/{projectId:guid}/skillbridge-card",
            async (string slug, Guid projectId, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
            {
                var uid = me.RequiredUserId;
                var ws = await db.Set<Workspace>().AsNoTracking().FirstOrDefaultAsync(w => w.Slug == slug, ct)
                    ?? throw ApiException.NotFound();
                var proj = await db.Set<Project>().IgnoreQueryFilters().AsNoTracking()
                    .FirstOrDefaultAsync(p => p.Id == projectId && p.WorkspaceId == ws.Id && p.DeletedAt == null, ct)
                    ?? throw ApiException.NotFound();

                if (!me.IsSystemAdmin && !await db.Set<ProjectMember>().AsNoTracking().AnyAsync(m => m.ProjectId == projectId && m.UserId == uid, ct))
                    throw ApiException.Forbidden();

                if (proj.SbProjectId is not { } sbProjectId)
                    return Results.Ok(new { linked = false });

                var sbProj = await db.Set<SbProject>().AsNoTracking().FirstOrDefaultAsync(p => p.Id == sbProjectId, ct);
                if (sbProj is null) return Results.Ok(new { linked = false });

                var company = await db.Set<SbCompany>().AsNoTracking().FirstOrDefaultAsync(c => c.Id == sbProj.CompanyId, ct);
                var settings = await db.Set<SbWorkspaceSettings>().AsNoTracking().FirstOrDefaultAsync(s => s.ProjectId == sbProjectId, ct);
                var canCreateTasks = proj.ArchivedAt is null && (settings?.MembersCanCreateTasks != false ||
                    !await db.Set<SbProjectMember>().AsNoTracking()
                        .Join(db.Set<SbStudentProfile>(), m => m.StudentId, s => s.Id, (m, s) => new { Member = m, s.UserId })
                        .AnyAsync(x => x.Member.ProjectId == sbProjectId && x.Member.IsActive
                            && x.Member.Role != "LEADER" && x.UserId == uid, ct));
                var membersCanScheduleMeetings = settings?.MembersCanScheduleMeetings ?? true;
                var isActiveStudentOnly = await db.Set<SbProjectMember>().AsNoTracking()
                    .Join(db.Set<SbStudentProfile>(), m => m.StudentId, s => s.Id, (m, s) => new { Member = m, s.UserId })
                    .AnyAsync(x => x.Member.ProjectId == sbProjectId && x.Member.IsActive && x.UserId == uid, ct);
                var canScheduleMeetings = proj.ArchivedAt is null && (membersCanScheduleMeetings || !isActiveStudentOnly);
                var lecturer = await (
                    from la in db.Set<SbLecturerAssignment>().AsNoTracking()
                    join lp in db.Set<SbLecturerProfile>().AsNoTracking() on la.LecturerId equals lp.Id
                    join u in db.Set<SbUser>().AsNoTracking() on lp.UserId equals u.Id
                    where la.ProjectId == sbProjectId && la.Status == "ACTIVE"
                    select new { u.Id, u.DisplayName, u.Email, lp.LecturerCode }
                ).FirstOrDefaultAsync(ct);

                var nextMilestone = await db.Set<SbProjectMilestone>().AsNoTracking()
                    .Where(m => m.ProjectId == sbProjectId && m.Status != "APPROVED")
                    .OrderBy(m => m.DueAt)
                    .Select(m => new { m.Id, m.Title, m.Sequence, m.Status, m.DueAt })
                    .FirstOrDefaultAsync(ct);

                return Results.Ok(new
                {
                    linked = true,
                    sbProjectId,
                    sbCompanyId = sbProj.CompanyId,
                    code = sbProj.Code,
                    title = sbProj.Title,
                    slug = sbProj.Slug,
                    status = sbProj.Status,
                    companyName = company?.Name,
                    companyLogoUrl = company?.LogoUrl,
                    lecturer,
                    nextMilestone,
                    membersCanCreateTasks = settings?.MembersCanCreateTasks ?? true,
                    canCreateTasks,
                    membersCanScheduleMeetings,
                    canScheduleMeetings,
                    isReadOnly = proj.ArchivedAt is not null,
                });
            }).WithTags("SkillBridge").RequireAuthorization();

        // Admin manual reconcile endpoint ("Đồng bộ lại")
        root.MapPost("/api/v1/admin/skillbridge/reconcile",
            async (ICurrentUser me, SkillBridgeReconciler reconciler, TwDbContext db, CancellationToken ct) =>
            {
                if (!me.IsSystemAdmin) throw ApiException.Forbidden();
                var memberSummary = await reconciler.ReconcileAsync(onlyUserId: null, ct);
                var workRepaired = await SkillBridgeProjectionHook.ReconcileAllWorkAsync(db, ct);
                return Results.Ok(new { memberSummary, workRepaired });
            }).WithTags("SkillBridge").RequireAuthorization();

        // Public single-use SSO code exchange endpoint (SkillBridge -> TeamWorkspace seamless handoff)
        root.MapPost("/api/v1/auth/sso-exchange", async (
            SsoExchangeRequest req,
            ISkillBridgeIdentitySync idSync,
            ISkillBridgeProjectSync projSync,
            CancellationToken ct) =>
        {
            var ticket = SsoTicketStore.Consume(req.Code);
            if (ticket is null)
                return Results.Unauthorized();

            if (!await idSync.EnsureUserAndCheckActiveAsync(ticket.UserId, ct))
                return Results.Unauthorized();

            await projSync.EnsureForUserAsync(ticket.UserId, ct);
            return Results.Ok(new SsoExchangeResult(
                ticket.AccessToken,
                ticket.RefreshToken,
                ticket.SessionId,
                ticket.RedirectPath));
        }).WithTags("Auth").AllowAnonymous();

        // Internal service-key endpoints (called ONLY by SkillBridge backend; nginx blocks /internal externally)
        var internalApi = root.MapGroup("/internal/v1/skillbridge")
            .WithTags("Internal")
            .AllowAnonymous()
            .AddEndpointFilter(async (ctx, next) =>
            {
                var header = ctx.HttpContext.Request.Headers["X-Service-Key"].ToString();
                if (!FixedTimeEquals(header, opts.ServiceKey))
                    return Results.StatusCode(StatusCodes.Status401Unauthorized);
                return await next(ctx);
            });

        internalApi.MapPost("/sso-tickets", (InternalCreateSsoTicketRequest r) =>
        {
            if (r.UserId == Guid.Empty || string.IsNullOrWhiteSpace(r.AccessToken) || string.IsNullOrWhiteSpace(r.RefreshToken))
                return Results.BadRequest();
            var code = SsoTicketStore.Issue(r.UserId, r.AccessToken, r.RefreshToken, r.SessionId, r.RedirectPath);
            return Results.Ok(new InternalCreateSsoTicketResult(code));
        });

        internalApi.MapPost("/projects/{sbProjectId:guid}/tasks", async (Guid sbProjectId, InternalCreateTaskRequest r, TwDbContext db, ForwardedWorkContext forwarded, CancellationToken ct) =>
        {
            var proj = await RequireLinkedProjectAsync(db, forwarded, sbProjectId, r.ActorUserId, ct);
            var states = await db.Set<WorkflowState>().Where(s => s.ProjectId == proj.Id).ToListAsync(ct);
            var state = states.FirstOrDefault(s => string.Equals(s.SbStatus, r.Status, StringComparison.OrdinalIgnoreCase))
                ?? states.OrderBy(s => s.Position).First();

            var maxSeq = await db.Set<WorkItem>().IgnoreQueryFilters().Where(i => i.ProjectId == proj.Id).Select(i => (int?)i.Sequence).MaxAsync(ct) ?? 0;
            var maxSort = await db.Set<WorkItem>().Where(i => i.ProjectId == proj.Id && i.ParentId == null && i.StateId == state.Id).Select(i => (double?)i.SortOrder).MaxAsync(ct) ?? 0;

            var item = new WorkItem
            {
                Id = Guid.CreateVersion7(),
                ProjectId = proj.Id,
                WorkspaceId = proj.WorkspaceId,
                Sequence = maxSeq + 1,
                Title = r.Title.Trim(),
                DescriptionHtml = string.IsNullOrWhiteSpace(r.Description) ? "" : $"<p>{System.Net.WebUtility.HtmlEncode(r.Description.Trim())}</p>",
                DescriptionText = r.Description?.Trim() ?? "",
                StateId = state.Id,
                Priority = SkillBridgeProjectionHook.ReversePriority(r.Priority),
                DueDate = SkillBridgeProjectionHook.FromUtcToVietnamDate(r.DueAt),
                SortOrder = maxSort + 1,
                CreatedBy = r.ActorUserId,
                CompletedAt = state.Group == StateGroup.Completed ? DateTimeOffset.UtcNow : null,
            };
            db.Set<WorkItem>().Add(item);

            var studentIds = (r.AssigneeStudentIds ?? (r.AssigneeStudentId.HasValue ? [r.AssigneeStudentId.Value] : [])).Distinct().ToList();
            if (studentIds.Count > 0)
            {
                var userIds = await ResolveAssigneesAsync(db, sbProjectId, studentIds, ct);
                foreach (var uid in userIds.Distinct())
                    db.Set<WorkItemAssignee>().Add(new WorkItemAssignee { Id = Guid.CreateVersion7(), ItemId = item.Id, UserId = uid });
            }

            await db.SaveChangesAsync(ct);
            var sbTask = await db.Set<SbProjectTask>().AsNoTracking().FirstAsync(t => t.Id == item.Id, ct);
            return Results.Ok(new InternalTaskIdResult(sbTask.Id, sbTask.Version));
        });

        internalApi.MapPatch("/projects/{sbProjectId:guid}/tasks/{taskId:guid}", async (Guid sbProjectId, Guid taskId, InternalUpdateTaskRequest r, TwDbContext db, ForwardedWorkContext forwarded, CancellationToken ct) =>
        {
            var proj = await RequireLinkedProjectAsync(db, forwarded, sbProjectId, r.ActorUserId, ct);
            await EnsureVersionAsync(db, sbProjectId, taskId, r.ExpectedVersion, ct);

            var item = await db.Set<WorkItem>().FirstOrDefaultAsync(i => i.Id == taskId && i.ProjectId == proj.Id && i.ParentId == null, ct)
                ?? throw ApiException.NotFound();

            item.Title = r.Title.Trim();
            item.DescriptionText = r.Description?.Trim() ?? "";
            item.DescriptionHtml = string.IsNullOrWhiteSpace(r.Description) ? "" : $"<p>{System.Net.WebUtility.HtmlEncode(r.Description.Trim())}</p>";
            item.Priority = SkillBridgeProjectionHook.ReversePriority(r.Priority);
            item.DueDate = SkillBridgeProjectionHook.FromUtcToVietnamDate(r.DueAt);

            await db.SaveChangesAsync(ct);
            var sbTask = await db.Set<SbProjectTask>().AsNoTracking().FirstAsync(t => t.Id == taskId, ct);
            return Results.Ok(new InternalTaskIdResult(sbTask.Id, sbTask.Version));
        });

        internalApi.MapPost("/projects/{sbProjectId:guid}/tasks/{taskId:guid}/move", async (Guid sbProjectId, Guid taskId, InternalMoveTaskRequest r, TwDbContext db, ForwardedWorkContext forwarded, CancellationToken ct) =>
        {
            var proj = await RequireLinkedProjectAsync(db, forwarded, sbProjectId, r.ActorUserId, ct);
            await EnsureVersionAsync(db, sbProjectId, taskId, r.ExpectedVersion, ct);

            var item = await db.Set<WorkItem>().FirstOrDefaultAsync(i => i.Id == taskId && i.ProjectId == proj.Id && i.ParentId == null, ct)
                ?? throw ApiException.NotFound();
            var targetState = await db.Set<WorkflowState>()
                .FirstOrDefaultAsync(s => s.ProjectId == proj.Id && s.SbStatus == r.Status.ToUpperInvariant(), ct)
                ?? throw ApiException.BadRequest($"Trạng thái không hợp lệ: {r.Status}");

            item.StateId = targetState.Id;
            item.SortOrder = r.SortOrder;
            item.CompletedAt = targetState.Group == StateGroup.Completed ? (item.CompletedAt ?? DateTimeOffset.UtcNow) : null;

            await db.SaveChangesAsync(ct);
            var sbTask = await db.Set<SbProjectTask>().AsNoTracking().FirstAsync(t => t.Id == taskId, ct);
            return Results.Ok(new InternalTaskIdResult(sbTask.Id, sbTask.Version));
        });

        internalApi.MapPost("/projects/{sbProjectId:guid}/tasks/{taskId:guid}/assign", async (Guid sbProjectId, Guid taskId, InternalAssignTaskRequest r, TwDbContext db, ForwardedWorkContext forwarded, CancellationToken ct) =>
        {
            var proj = await RequireLinkedProjectAsync(db, forwarded, sbProjectId, r.ActorUserId, ct);
            await EnsureVersionAsync(db, sbProjectId, taskId, r.ExpectedVersion, ct);

            var item = await db.Set<WorkItem>().FirstOrDefaultAsync(i => i.Id == taskId && i.ProjectId == proj.Id && i.ParentId == null, ct)
                ?? throw ApiException.NotFound();

            var targetStudentIds = (r.StudentIds ?? (r.StudentId.HasValue ? [r.StudentId.Value] : [])).Distinct().ToList();
            var targetUserIds = await ResolveAssigneesAsync(db, sbProjectId, targetStudentIds, ct);

            var existing = await db.Set<WorkItemAssignee>().Where(a => a.ItemId == item.Id).ToListAsync(ct);
            foreach (var rem in existing.Where(e => !targetUserIds.Contains(e.UserId)))
                db.Set<WorkItemAssignee>().Remove(rem);
            foreach (var uid in targetUserIds.Where(u => existing.All(e => e.UserId != u)))
                db.Set<WorkItemAssignee>().Add(new WorkItemAssignee { Id = Guid.CreateVersion7(), ItemId = item.Id, UserId = uid });

            await db.SaveChangesAsync(ct);
            var sbTask = await db.Set<SbProjectTask>().AsNoTracking().FirstAsync(t => t.Id == taskId, ct);
            return Results.Ok(new InternalTaskIdResult(sbTask.Id, sbTask.Version));
        });

        internalApi.MapDelete("/projects/{sbProjectId:guid}/tasks/{taskId:guid}", async (Guid sbProjectId, Guid taskId, Guid actorUserId, Guid expectedVersion, TwDbContext db, ForwardedWorkContext forwarded, CancellationToken ct) =>
        {
            var proj = await RequireLinkedProjectAsync(db, forwarded, sbProjectId, actorUserId, ct);
            await EnsureVersionAsync(db, sbProjectId, taskId, expectedVersion, ct);

            var item = await db.Set<WorkItem>().FirstOrDefaultAsync(i => i.Id == taskId && i.ProjectId == proj.Id && i.ParentId == null, ct)
                ?? throw ApiException.NotFound();
            item.DeletedAt = DateTimeOffset.UtcNow;

            await db.SaveChangesAsync(ct);
            return Results.NoContent();
        });

        internalApi.MapPost("/projects/{sbProjectId:guid}/tasks/{taskId:guid}/comments", async (Guid sbProjectId, Guid taskId, InternalCreateCommentRequest r, TwDbContext db, ForwardedWorkContext forwarded, CancellationToken ct) =>
        {
            var proj = await RequireLinkedProjectAsync(db, forwarded, sbProjectId, r.ActorUserId, ct);
            var itemExists = await db.Set<WorkItem>().AnyAsync(i => i.Id == taskId && i.ProjectId == proj.Id && i.ParentId == null, ct);
            if (!itemExists) throw ApiException.NotFound();

            var c = new Comment
            {
                Id = Guid.CreateVersion7(),
                ItemId = taskId,
                AuthorId = r.ActorUserId,
                BodyHtml = $"<p>{System.Net.WebUtility.HtmlEncode(r.Content.Trim())}</p>",
                BodyText = r.Content.Trim(),
            };
            db.Set<Comment>().Add(c);
            await db.SaveChangesAsync(ct);
            return Results.Ok(new InternalItemIdResult(c.Id));
        });

        internalApi.MapDelete("/projects/{sbProjectId:guid}/tasks/{taskId:guid}/comments/{commentId:guid}", async (Guid sbProjectId, Guid taskId, Guid commentId, Guid actorUserId, TwDbContext db, ForwardedWorkContext forwarded, CancellationToken ct) =>
        {
            var proj = await RequireLinkedProjectAsync(db, forwarded, sbProjectId, actorUserId, ct);
            var c = await db.Set<Comment>().FirstOrDefaultAsync(x => x.Id == commentId && x.ItemId == taskId, ct)
                ?? throw ApiException.NotFound();
            c.DeletedAt = DateTimeOffset.UtcNow;
            await db.SaveChangesAsync(ct);
            return Results.NoContent();
        });

        internalApi.MapPost("/projects/{sbProjectId:guid}/tasks/{taskId:guid}/checklist", async (Guid sbProjectId, Guid taskId, InternalCreateChecklistRequest r, TwDbContext db, ForwardedWorkContext forwarded, CancellationToken ct) =>
        {
            var proj = await RequireLinkedProjectAsync(db, forwarded, sbProjectId, r.ActorUserId, ct);
            await EnsureVersionAsync(db, sbProjectId, taskId, r.ExpectedVersion, ct);
            var todoState = await db.Set<WorkflowState>().FirstOrDefaultAsync(s => s.ProjectId == proj.Id && s.SbStatus == "TODO", ct)
                ?? await db.Set<WorkflowState>().Where(s => s.ProjectId == proj.Id).OrderBy(s => s.Position).FirstAsync(ct);
            var maxSeq = await db.Set<WorkItem>().IgnoreQueryFilters().Where(i => i.ProjectId == proj.Id).Select(i => (int?)i.Sequence).MaxAsync(ct) ?? 0;
            var maxSort = await db.Set<WorkItem>().Where(i => i.ProjectId == proj.Id && i.ParentId == taskId).Select(i => (double?)i.SortOrder).MaxAsync(ct) ?? 0;

            var child = new WorkItem
            {
                Id = Guid.CreateVersion7(),
                ProjectId = proj.Id,
                WorkspaceId = proj.WorkspaceId,
                Sequence = maxSeq + 1,
                Title = r.Title.Trim(),
                StateId = todoState.Id,
                ParentId = taskId,
                SortOrder = maxSort + 1,
                CreatedBy = r.ActorUserId,
            };
            db.Set<WorkItem>().Add(child);
            await db.SaveChangesAsync(ct);
            return Results.Ok(new InternalItemIdResult(child.Id));
        });

        internalApi.MapPatch("/projects/{sbProjectId:guid}/tasks/{taskId:guid}/checklist/{itemId:guid}", async (Guid sbProjectId, Guid taskId, Guid itemId, InternalUpdateChecklistRequest r, TwDbContext db, ForwardedWorkContext forwarded, CancellationToken ct) =>
        {
            var proj = await RequireLinkedProjectAsync(db, forwarded, sbProjectId, r.ActorUserId, ct);
            await EnsureVersionAsync(db, sbProjectId, taskId, r.ExpectedVersion, ct);
            var child = await db.Set<WorkItem>().FirstOrDefaultAsync(i => i.Id == itemId && i.ProjectId == proj.Id && i.ParentId == taskId, ct)
                ?? throw ApiException.NotFound();

            child.Title = r.Title.Trim();
            var states = await db.Set<WorkflowState>().Where(s => s.ProjectId == proj.Id).ToListAsync(ct);
            var targetState = r.IsCompleted
                ? states.FirstOrDefault(s => s.SbStatus == "DONE" || s.Group == StateGroup.Completed)
                : states.FirstOrDefault(s => s.SbStatus == "TODO" || s.Group == StateGroup.Unstarted);
            if (targetState is not null)
            {
                child.StateId = targetState.Id;
                child.CompletedAt = r.IsCompleted ? (child.CompletedAt ?? DateTimeOffset.UtcNow) : null;
            }
            await db.SaveChangesAsync(ct);
            return Results.Ok(new InternalItemIdResult(child.Id));
        });

        internalApi.MapDelete("/projects/{sbProjectId:guid}/tasks/{taskId:guid}/checklist/{itemId:guid}", async (Guid sbProjectId, Guid taskId, Guid itemId, Guid actorUserId, Guid expectedVersion, TwDbContext db, ForwardedWorkContext forwarded, CancellationToken ct) =>
        {
            var proj = await RequireLinkedProjectAsync(db, forwarded, sbProjectId, actorUserId, ct);
            await EnsureVersionAsync(db, sbProjectId, taskId, expectedVersion, ct);
            var child = await db.Set<WorkItem>().FirstOrDefaultAsync(i => i.Id == itemId && i.ProjectId == proj.Id && i.ParentId == taskId, ct)
                ?? throw ApiException.NotFound();
            child.DeletedAt = DateTimeOffset.UtcNow;
            await db.SaveChangesAsync(ct);
            return Results.NoContent();
        });

        internalApi.MapPost("/projects/{sbProjectId:guid}/iot-share", async (Guid sbProjectId, InternalIotShareRequest r, TwDbContext db, CancellationToken ct) =>
        {
            var proj = await db.Set<Project>().IgnoreQueryFilters()
                .FirstOrDefaultAsync(p => p.SbProjectId == sbProjectId && p.DeletedAt == null, ct)
                ?? throw ApiException.NotFound("Đề tài chưa liên kết với TeamWorkspace.");

            var conn = db.Database.GetDbConnection();
            var shouldClose = conn.State != System.Data.ConnectionState.Open;
            if (shouldClose) await conn.OpenAsync(ct);
            try
            {
                Guid? existingId = null;
                Guid? existingToken = null;
                string circuitJson = string.Empty;

                using (var sel = conn.CreateCommand())
                {
                    sel.CommandText = "SELECT TOP(1) [Id], [ShareToken], [CircuitJson] FROM [tw].[IotProjects] WHERE [ProjectId] = @pid;";
                    var p = sel.CreateParameter(); p.ParameterName = "@pid"; p.Value = proj.Id;
                    sel.Parameters.Add(p);
                    using var reader = await sel.ExecuteReaderAsync(ct);
                    if (await reader.ReadAsync(ct))
                    {
                        existingId = reader.GetGuid(0);
                        existingToken = reader.IsDBNull(1) ? null : reader.GetGuid(1);
                        circuitJson = reader.IsDBNull(2) ? string.Empty : reader.GetString(2);
                    }
                }

                Guid? finalToken = r.Enable ? (existingToken ?? Guid.CreateVersion7()) : null;
                var now = DateTimeOffset.UtcNow;

                if (existingId is null)
                {
                    var newId = Guid.CreateVersion7();
                    using var ins = conn.CreateCommand();
                    ins.CommandText = """
                        INSERT INTO [tw].[IotProjects] ([Id], [ProjectId], [WorkspaceId], [SketchSource], [SketchFilesJson], [CircuitJson], [ShareToken], [CreatedAt], [UpdatedAt])
                        VALUES (@id, @pid, @wid, N'', N'{"sketch.ino":""}', N'{"version":1,"parts":[],"wires":[]}', @tok, @now, @now);
                        """;
                    var p1 = ins.CreateParameter(); p1.ParameterName = "@id"; p1.Value = newId; ins.Parameters.Add(p1);
                    var p2 = ins.CreateParameter(); p2.ParameterName = "@pid"; p2.Value = proj.Id; ins.Parameters.Add(p2);
                    var p3 = ins.CreateParameter(); p3.ParameterName = "@wid"; p3.Value = proj.WorkspaceId; ins.Parameters.Add(p3);
                    var p4 = ins.CreateParameter(); p4.ParameterName = "@tok"; p4.Value = finalToken.HasValue ? finalToken.Value : DBNull.Value; ins.Parameters.Add(p4);
                    var p5 = ins.CreateParameter(); p5.ParameterName = "@now"; p5.Value = now; ins.Parameters.Add(p5);
                    await ins.ExecuteNonQueryAsync(ct);
                }
                else
                {
                    using var upd = conn.CreateCommand();
                    upd.CommandText = "UPDATE [tw].[IotProjects] SET [ShareToken] = @tok, [UpdatedAt] = @now WHERE [Id] = @id;";
                    var p1 = upd.CreateParameter(); p1.ParameterName = "@tok"; p1.Value = finalToken.HasValue ? finalToken.Value : DBNull.Value; upd.Parameters.Add(p1);
                    var p2 = upd.CreateParameter(); p2.ParameterName = "@now"; p2.Value = now; upd.Parameters.Add(p2);
                    var p3 = upd.CreateParameter(); p3.ParameterName = "@id"; p3.Value = existingId.Value; upd.Parameters.Add(p3);
                    await upd.ExecuteNonQueryAsync(ct);
                }

                var has3DModel = !string.IsNullOrWhiteSpace(circuitJson)
                    && circuitJson.Contains("\"model\"", StringComparison.OrdinalIgnoreCase)
                    && circuitJson.Contains("\"items\"", StringComparison.OrdinalIgnoreCase);

                return Results.Ok(new InternalIotShareResponse(finalToken?.ToString("N"), has3DModel));
            }
            finally
            {
                if (shouldClose) await conn.CloseAsync();
            }
        });
    }

    private static async Task<Project> RequireLinkedProjectAsync(TwDbContext db, ForwardedWorkContext forwarded, Guid sbProjectId, Guid actorUserId, CancellationToken ct)
    {
        var proj = await db.Set<Project>().IgnoreQueryFilters()
            .FirstOrDefaultAsync(p => p.SbProjectId == sbProjectId && p.DeletedAt == null, ct)
            ?? throw ApiException.NotFound("Đề tài chưa liên kết với TeamWorkspace.");
        if (proj.ArchivedAt is not null)
            throw new ApiException(409, "project_archived", "Dự án đã hoàn thành hoặc tạm ngưng (chỉ đọc).");

        var isMember = await db.Set<ProjectMember>().AsNoTracking()
            .AnyAsync(m => m.ProjectId == proj.Id && m.UserId == actorUserId, ct);
        var isAdmin = await db.Set<User>().AsNoTracking().AnyAsync(u => u.Id == actorUserId && u.IsSystemAdmin, ct);
        if (!isMember && !isAdmin)
            throw ApiException.Forbidden("Người dùng không phải thành viên của dự án liên kết.");
        forwarded.ActorId = actorUserId;
        forwarded.ProjectId = proj.Id;
        return proj;
    }

    private static async Task<List<Guid>> ResolveAssigneesAsync(TwDbContext db, Guid projectId, List<Guid> studentIds, CancellationToken ct)
    {
        if (studentIds.Count == 0) return [];
        var users = await (from member in db.Set<SbProjectMember>().AsNoTracking()
                           join profile in db.Set<SbStudentProfile>() on member.StudentId equals profile.Id
                           where member.ProjectId == projectId && member.IsActive && studentIds.Contains(member.StudentId)
                           select profile.UserId).Distinct().ToListAsync(ct);
        if (users.Count != studentIds.Count)
            throw ApiException.Forbidden("Chỉ có thể giao việc cho sinh viên đang tham gia dự án.");
        return users;
    }

    private static async Task EnsureVersionAsync(TwDbContext db, Guid sbProjectId, Guid taskId, Guid expectedVersion, CancellationToken ct)
    {
        var sbTask = await db.Set<SbProjectTask>()
            .FirstOrDefaultAsync(t => t.Id == taskId && t.ProjectId == sbProjectId && !t.IsDeleted, ct)
            ?? throw ApiException.NotFound();
        if (sbTask.Version != expectedVersion)
            throw new ApiException(409, "concurrency_conflict", "Công việc đã được cập nhật bởi người khác. Vui lòng tải lại và thử lại.");
    }

    private static bool FixedTimeEquals(string provided, string expected)
    {
        if (string.IsNullOrEmpty(expected) || string.IsNullOrEmpty(provided)) return false;
        var a = Encoding.UTF8.GetBytes(provided);
        var b = Encoding.UTF8.GetBytes(expected);
        return a.Length == b.Length && CryptographicOperations.FixedTimeEquals(a, b);
    }
}
