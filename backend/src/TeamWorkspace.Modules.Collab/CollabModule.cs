using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using TeamWorkspace.Modules.Workspaces;
using TeamWorkspace.SharedKernel;

namespace TeamWorkspace.Modules.Collab;

public sealed record FavoriteRequest(string TargetType, Guid TargetId, Guid? FolderId);
public sealed record FolderRequest(string Name);
public sealed record RecentRequest(string TargetType, Guid TargetId);
public sealed record QuickLinkRequest(string Title, string Url);
public sealed record StickyRequest(string Title, string? ContentHtml, string? Color);
public sealed record PrefsRequest(bool ItemAssigned, bool CommentOnSubscribed, bool Invites, bool Mentions, bool EmailNotifications);
public sealed record PrefValueRequest(string ValueJson);
public sealed record PageRequest(string Title, string? ContentHtml, Guid? ParentId);
public sealed record IntakeCreateRequest(string Title, string? DescriptionHtml, string? Priority, string? Email);
public sealed record IntakeUpdateRequest(string? Title, string? DescriptionHtml, string? Priority, string? Status);

public sealed class CollabModule : IModule
{
    public string Name => "Collab";

    public void ConfigureServices(IServiceCollection services, IConfiguration config)
    {
        services.AddScoped<IEventHandler<WorkItemEvent>, NotificationHandlers>();
        services.AddScoped<IEventHandler<CommentEvent>, NotificationHandlers>();
        services.AddScoped<IEventHandler<WorkspaceInviteEvent>, NotificationHandlers>();
    }

    public void ConfigureModel(ModelBuilder model)
    {
        model.Entity<Favorite>(e => e.HasIndex(f => new { f.UserId, f.TargetType, f.TargetId }).IsUnique());
        model.Entity<RecentVisit>(e => e.HasIndex(r => new { r.UserId, r.VisitedAt }));
        model.Entity<Notification>(e => e.HasIndex(n => new { n.UserId, n.CreatedAt }));
        model.Entity<NotificationPreference>(e => e.HasIndex(n => n.UserId).IsUnique());
        model.Entity<UserPreference>(e => e.HasIndex(u => new { u.UserId, u.Key }).IsUnique());
        model.Entity<Page>(e => e.HasIndex(p => new { p.ProjectId, p.Position }));
        model.Entity<IntakeItem>(e => e.HasIndex(i => new { i.ProjectId, i.Status }));
    }

    public void MapEndpoints(IEndpointRouteBuilder root)
    {
        var ws = root.MapGroup("/api/v1/workspaces/{slug}").WithTags("Collab").RequireAuthorization();

        // ---------- favorites ----------
        ws.MapGet("/favorites", async (string slug, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var uid = me.RequiredUserId;
            var (w, _) = await WsAccess.RequireAsync(db, slug, uid, WsRole.Guest, ct);
            var rows = await db.Set<Favorite>().Where(f => f.UserId == uid && f.WorkspaceId == w.Id).ToListAsync(ct);
            var result = new List<object>();
            foreach (var f in rows)
            {
                object? detail = f.TargetType switch
                {
                    "project" => await db.Set<Modules.Work.Project>().Where(p => p.Id == f.TargetId).Select(p => new { p.Name, key = p.Key, p.Icon, p.Color }).FirstOrDefaultAsync(ct),
                    "page" => await db.Set<Page>().Where(p => p.Id == f.TargetId).Select(p => new { Name = p.Title, key = "", Icon = "page", Color = "#46505c" }).FirstOrDefaultAsync(ct),
                    _ => null,
                };
                result.Add(new { f.Id, f.TargetType, f.TargetId, f.FolderId, detail });
            }
            return Results.Ok(result);
        });

        ws.MapPost("/favorites", async (string slug, FavoriteRequest r, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var uid = me.RequiredUserId;
            var (w, _) = await WsAccess.RequireAsync(db, slug, uid, WsRole.Guest, ct);
            var existing = await db.Set<Favorite>().FirstOrDefaultAsync(f => f.UserId == uid && f.TargetType == r.TargetType && f.TargetId == r.TargetId, ct);
            if (existing is null) { db.Add(new Favorite { UserId = uid, WorkspaceId = w.Id, TargetType = r.TargetType, TargetId = r.TargetId, FolderId = r.FolderId }); await db.SaveChangesAsync(ct); }
            return Results.Ok(new { favorited = true });
        });

        ws.MapDelete("/favorites", async (string slug, string targetType, Guid targetId, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var uid = me.RequiredUserId;
            await WsAccess.RequireAsync(db, slug, uid, WsRole.Guest, ct);
            var f = await db.Set<Favorite>().FirstOrDefaultAsync(x => x.UserId == uid && x.TargetType == targetType && x.TargetId == targetId, ct);
            if (f is not null) { db.Remove(f); await db.SaveChangesAsync(ct); }
            return Results.Ok(new { favorited = false });
        });

        ws.MapPost("/favorite-folders", async (string slug, FolderRequest r, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var uid = me.RequiredUserId;
            var (w, _) = await WsAccess.RequireAsync(db, slug, uid, WsRole.Guest, ct);
            var f = new FavoriteFolder { WorkspaceId = w.Id, UserId = uid, Name = r.Name.Trim() };
            db.Add(f);
            await db.SaveChangesAsync(ct);
            return Results.Created("", new { f.Id, f.Name });
        });

        ws.MapGet("/favorite-folders", async (string slug, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var uid = me.RequiredUserId;
            var (w, _) = await WsAccess.RequireAsync(db, slug, uid, WsRole.Guest, ct);
            return Results.Ok(await db.Set<FavoriteFolder>().Where(f => f.WorkspaceId == w.Id && f.UserId == uid).OrderBy(f => f.Position).Select(f => new { f.Id, f.Name }).ToListAsync(ct));
        });

        // ---------- recents ----------
        ws.MapPost("/recents", async (string slug, RecentRequest r, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var uid = me.RequiredUserId;
            var (w, _) = await WsAccess.RequireAsync(db, slug, uid, WsRole.Guest, ct);
            var existing = await db.Set<RecentVisit>().Where(x => x.UserId == uid && x.TargetType == r.TargetType && x.TargetId == r.TargetId).ToListAsync(ct);
            db.RemoveRange(existing);
            db.Add(new RecentVisit { UserId = uid, WorkspaceId = w.Id, TargetType = r.TargetType, TargetId = r.TargetId, VisitedAt = DateTimeOffset.UtcNow });
            var all = await db.Set<RecentVisit>().Where(x => x.UserId == uid).OrderByDescending(x => x.VisitedAt).ToListAsync(ct);
            db.RemoveRange(all.Skip(30));
            await db.SaveChangesAsync(ct);
            return Results.NoContent();
        });

        ws.MapGet("/recents", async (string slug, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var uid = me.RequiredUserId;
            var (w, _) = await WsAccess.RequireAsync(db, slug, uid, WsRole.Guest, ct);
            var rows = await db.Set<RecentVisit>().Where(x => x.UserId == uid && x.WorkspaceId == w.Id).OrderByDescending(x => x.VisitedAt).Take(15).ToListAsync(ct);
            var result = new List<object>();
            foreach (var r in rows)
            {
                object? detail = r.TargetType switch
                {
                    "project" => await db.Set<Modules.Work.Project>().Where(p => p.Id == r.TargetId).Select(p => new { name = p.Name, key = p.Key, p.Icon, p.Color, url = "" }).FirstOrDefaultAsync(ct),
                    "item" => await db.Set<Modules.Work.WorkItem>().Where(i => i.Id == r.TargetId).Select(i => new { name = i.Title, key = "", Icon = "item", Color = "#46505c", url = "" }).FirstOrDefaultAsync(ct),
                    "page" => await db.Set<Page>().Where(p => p.Id == r.TargetId).Select(p => new { name = p.Title, key = "", Icon = "page", Color = "#46505c", url = "" }).FirstOrDefaultAsync(ct),
                    _ => null,
                };
                if (detail is not null) result.Add(new { r.TargetType, r.TargetId, r.VisitedAt, detail });
            }
            return Results.Ok(result);
        });

        // ---------- quick links ----------
        ws.MapGet("/quick-links", async (string slug, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var (w, _) = await WsAccess.RequireAsync(db, slug, me.RequiredUserId, WsRole.Guest, ct);
            return Results.Ok(await db.Set<QuickLink>().Where(l => l.WorkspaceId == w.Id).OrderBy(l => l.Position).Select(l => new { l.Id, l.Title, l.Url }).ToListAsync(ct));
        });

        ws.MapPost("/quick-links", async (string slug, QuickLinkRequest r, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var (w, _) = await WsAccess.RequireAsync(db, slug, me.RequiredUserId, WsRole.Member, ct);
            var max = await db.Set<QuickLink>().Where(l => l.WorkspaceId == w.Id).MaxAsync(l => (double?)l.Position, ct) ?? 0;
            var l = new QuickLink { WorkspaceId = w.Id, Title = r.Title.Trim(), Url = r.Url.Trim(), Position = max + 1000, CreatedBy = me.RequiredUserId };
            db.Add(l);
            await db.SaveChangesAsync(ct);
            return Results.Created("", new { l.Id, l.Title, l.Url });
        });

        ws.MapDelete("/quick-links/{lid:guid}", async (string slug, Guid lid, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var (w, _) = await WsAccess.RequireAsync(db, slug, me.RequiredUserId, WsRole.Admin, ct);
            var l = await db.Set<QuickLink>().FirstOrDefaultAsync(x => x.Id == lid && x.WorkspaceId == w.Id, ct) ?? throw ApiException.NotFound();
            l.DeletedAt = DateTimeOffset.UtcNow;
            await db.SaveChangesAsync(ct);
            return Results.NoContent();
        });

        // ---------- stickies ----------
        ws.MapGet("/stickies", async (string slug, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var uid = me.RequiredUserId;
            var (w, _) = await WsAccess.RequireAsync(db, slug, uid, WsRole.Guest, ct);
            return Results.Ok(await db.Set<Sticky>().Where(s => s.WorkspaceId == w.Id && s.OwnerId == uid).OrderBy(s => s.Position)
                .Select(s => new { s.Id, s.Title, s.ContentHtml, s.Color, s.Position, s.UpdatedAt }).ToListAsync(ct));
        });

        ws.MapPost("/stickies", async (string slug, StickyRequest r, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var uid = me.RequiredUserId;
            var (w, _) = await WsAccess.RequireAsync(db, slug, uid, WsRole.Guest, ct);
            var max = await db.Set<Sticky>().Where(s => s.WorkspaceId == w.Id && s.OwnerId == uid).MaxAsync(s => (double?)s.Position, ct) ?? 0;
            var s = new Sticky { WorkspaceId = w.Id, OwnerId = uid, Title = r.Title.Trim(), ContentHtml = r.ContentHtml ?? "", Color = r.Color ?? "#fff3cd", Position = max + 1000 };
            db.Add(s);
            await db.SaveChangesAsync(ct);
            return Results.Created("", new { s.Id, s.Title });
        });

        ws.MapPatch("/stickies/{sid:guid}", async (string slug, Guid sid, StickyRequest r, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var uid = me.RequiredUserId;
            await WsAccess.RequireAsync(db, slug, uid, WsRole.Guest, ct);
            var s = await db.Set<Sticky>().FirstOrDefaultAsync(x => x.Id == sid && x.OwnerId == uid, ct) ?? throw ApiException.NotFound();
            s.Title = r.Title.Trim(); if (r.ContentHtml is not null) s.ContentHtml = r.ContentHtml; if (r.Color is not null) s.Color = r.Color;
            await db.SaveChangesAsync(ct);
            return Results.NoContent();
        });

        ws.MapDelete("/stickies/{sid:guid}", async (string slug, Guid sid, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var uid = me.RequiredUserId;
            await WsAccess.RequireAsync(db, slug, uid, WsRole.Guest, ct);
            var s = await db.Set<Sticky>().FirstOrDefaultAsync(x => x.Id == sid && x.OwnerId == uid, ct) ?? throw ApiException.NotFound();
            s.DeletedAt = DateTimeOffset.UtcNow;
            await db.SaveChangesAsync(ct);
            return Results.NoContent();
        });

        // ---------- home ----------
        ws.MapGet("/home", async (string slug, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var uid = me.RequiredUserId;
            var (w, _) = await WsAccess.RequireAsync(db, slug, uid, WsRole.Guest, ct);
            var assignedIds = db.Set<Modules.Work.WorkItemAssignee>().Where(a => a.UserId == uid).Select(a => a.ItemId);
            var myItems = await db.Set<Modules.Work.WorkItem>().Where(i => i.WorkspaceId == w.Id && i.ArchivedAt == null && assignedIds.Contains(i.Id))
                .OrderBy(i => i.DueDate == null).ThenBy(i => i.DueDate).Take(20)
                .Select(i => new { i.Id, i.Title, i.DueDate, i.ProjectId, i.Priority, i.Sequence }).ToListAsync(ct);
            var createdCount = await db.Set<Modules.Work.WorkItem>().CountAsync(i => i.WorkspaceId == w.Id && i.CreatedBy == uid && i.ArchivedAt == null, ct);
            var assignedCount = await db.Set<Modules.Work.WorkItem>().CountAsync(i => i.WorkspaceId == w.Id && i.ArchivedAt == null && assignedIds.Contains(i.Id), ct);
            var doneStates = await db.Set<Modules.Work.WorkflowState>().Where(s => s.WorkspaceId == w.Id && s.Group == Modules.Work.StateGroup.Completed).Select(s => s.Id).ToListAsync(ct);
            var doneCount = await db.Set<Modules.Work.WorkItem>().CountAsync(i => i.WorkspaceId == w.Id && i.ArchivedAt == null && assignedIds.Contains(i.Id) && doneStates.Contains(i.StateId), ct);
            var projectIds = myItems.Select(i => i.ProjectId).Distinct().ToList();
            var projects = await db.Set<Modules.Work.Project>().Where(p => projectIds.Contains(p.Id)).ToDictionaryAsync(p => p.Id, p => p.Key, ct);
            return Results.Ok(new
            {
                stats = new { assigned = assignedCount, created = createdCount, completed = doneCount },
                myItems = myItems.Select(i => new { i.Id, i.Title, i.DueDate, i.Priority, key = projects.GetValueOrDefault(i.ProjectId) + "-" + i.Sequence, i.ProjectId }),
            });
        });

        // ---------- preferences ----------
        ws.MapGet("/preferences/{key}", async (string slug, string key, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var p = await db.Set<UserPreference>().FirstOrDefaultAsync(x => x.UserId == me.RequiredUserId && x.Key == key, ct);
            return Results.Ok(new { key, valueJson = p?.ValueJson ?? "{}" });
        });

        ws.MapPut("/preferences/{key}", async (string slug, string key, PrefValueRequest r, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var uid = me.RequiredUserId;
            var p = await db.Set<UserPreference>().FirstOrDefaultAsync(x => x.UserId == uid && x.Key == key, ct);
            if (p is null) { p = new UserPreference { UserId = uid, Key = key, ValueJson = r.ValueJson }; db.Add(p); }
            else p.ValueJson = r.ValueJson;
            await db.SaveChangesAsync(ct);
            return Results.NoContent();
        });

        // ---------- notifications ----------
        var ng = root.MapGroup("/api/v1/notifications").WithTags("Notifications").RequireAuthorization();

        ng.MapGet("/", async (string? filter, int? page, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var uid = me.RequiredUserId;
            var q = db.Set<Notification>().Where(n => n.UserId == uid);
            q = filter switch
            {
                "unread" => q.Where(n => n.ReadAt == null && n.ArchivedAt == null),
                "read" => q.Where(n => n.ReadAt != null && n.ArchivedAt == null),
                "archived" => q.Where(n => n.ArchivedAt != null),
                _ => q.Where(n => n.ArchivedAt == null),
            };
            var total = await q.CountAsync(ct);
            var rows = await q.OrderByDescending(n => n.CreatedAt).Skip(((page is null or < 1 ? 1 : page.Value) - 1) * 30).Take(30).ToListAsync(ct);
            return Results.Ok(new { total, items = rows.Select(n => new { n.Id, n.Kind, n.Title, n.Body, n.Url, read = n.ReadAt != null, n.CreatedAt }) });
        });

        ng.MapGet("/unread-count", async (ICurrentUser me, TwDbContext db, CancellationToken ct) =>
            Results.Ok(new { count = await db.Set<Notification>().CountAsync(n => n.UserId == me.RequiredUserId && n.ReadAt == null && n.ArchivedAt == null, ct) }));

        ng.MapPost("/{nid:guid}/read", async (Guid nid, bool? unread, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var n = await db.Set<Notification>().FirstOrDefaultAsync(x => x.Id == nid && x.UserId == me.RequiredUserId, ct) ?? throw ApiException.NotFound();
            n.ReadAt = unread == true ? null : DateTimeOffset.UtcNow;
            await db.SaveChangesAsync(ct);
            return Results.NoContent();
        });

        ng.MapPost("/{nid:guid}/archive", async (Guid nid, bool? restore, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var n = await db.Set<Notification>().FirstOrDefaultAsync(x => x.Id == nid && x.UserId == me.RequiredUserId, ct) ?? throw ApiException.NotFound();
            n.ArchivedAt = restore == true ? null : DateTimeOffset.UtcNow;
            await db.SaveChangesAsync(ct);
            return Results.NoContent();
        });

        ng.MapPost("/mark-all-read", async (ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var rows = await db.Set<Notification>().Where(n => n.UserId == me.RequiredUserId && n.ReadAt == null).ToListAsync(ct);
            foreach (var n in rows) n.ReadAt = DateTimeOffset.UtcNow;
            await db.SaveChangesAsync(ct);
            return Results.Ok(new { marked = rows.Count });
        });

        ng.MapGet("/preferences", async (ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var p = await db.Set<NotificationPreference>().FirstOrDefaultAsync(x => x.UserId == me.RequiredUserId, ct) ?? new NotificationPreference();
            return Results.Ok(p);
        });

        ng.MapPut("/preferences", async (PrefsRequest r, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var uid = me.RequiredUserId;
            var p = await db.Set<NotificationPreference>().FirstOrDefaultAsync(x => x.UserId == uid, ct);
            if (p is null) { p = new NotificationPreference { UserId = uid }; db.Add(p); }
            p.ItemAssigned = r.ItemAssigned; p.CommentOnSubscribed = r.CommentOnSubscribed; p.Invites = r.Invites; p.Mentions = r.Mentions; p.EmailNotifications = r.EmailNotifications;
            await db.SaveChangesAsync(ct);
            return Results.NoContent();
        });

        // ---------- pages ----------
        var pg = root.MapGroup("/api/v1/workspaces/{slug}/projects/{pid:guid}/pages").WithTags("Pages").RequireAuthorization();

        pg.MapGet("/", async (string slug, Guid pid, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var (_, p, _, _) = await Modules.Work.ProjectAccess.RequireReadAsync(db, slug, pid, me.RequiredUserId, ct);
            return Results.Ok(await db.Set<Page>().Where(x => x.ProjectId == p.Id && x.ArchivedAt == null).OrderBy(x => x.Position)
                .Select(x => new { x.Id, x.Title, x.ParentId, x.Position, x.UpdatedAt }).ToListAsync(ct));
        });

        pg.MapPost("/", async (string slug, Guid pid, PageRequest r, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var (_, p, _, _) = await Modules.Work.ProjectAccess.RequireWriteAsync(db, slug, pid, me.RequiredUserId, ct);
            new Validation().Required(r.Title, "title", "Tiêu đề trang", 200, 1).ThrowIfInvalid();
            var max = await db.Set<Page>().Where(x => x.ProjectId == p.Id).MaxAsync(x => (double?)x.Position, ct) ?? 0;
            var page = new Page { ProjectId = p.Id, WorkspaceId = p.WorkspaceId, Title = r.Title.Trim(), ParentId = r.ParentId, Position = max + 1000 };
            db.Add(page);
            await db.SaveChangesAsync(ct);
            return Results.Created("", new { page.Id, page.Title });
        });

        pg.MapGet("/{pgid:guid}", async (string slug, Guid pid, Guid pgid, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            await Modules.Work.ProjectAccess.RequireReadAsync(db, slug, pid, me.RequiredUserId, ct);
            var page = await db.Set<Page>().FirstOrDefaultAsync(x => x.Id == pgid && x.ProjectId == pid, ct) ?? throw ApiException.NotFound();
            return Results.Ok(new { page.Id, page.Title, page.ContentHtml, page.ParentId, page.IsLocked, page.UpdatedAt });
        });

        pg.MapPatch("/{pgid:guid}", async (string slug, Guid pid, Guid pgid, PageRequest r, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var uid = me.RequiredUserId;
            await Modules.Work.ProjectAccess.RequireWriteAsync(db, slug, pid, uid, ct);
            var page = await db.Set<Page>().FirstOrDefaultAsync(x => x.Id == pgid && x.ProjectId == pid, ct) ?? throw ApiException.NotFound();
            if (page.IsLocked) throw ApiException.BadRequest("Trang đã bị khóa.");
            if (r.Title is not null) page.Title = r.Title.Trim();
            if (r.ContentHtml is not null && r.ContentHtml != page.ContentHtml)
            {
                db.Add(new PageVersion { PageId = page.Id, Html = page.ContentHtml, Text = page.ContentText, SavedBy = uid });
                page.ContentHtml = r.ContentHtml;
                page.ContentText = System.Text.RegularExpressions.Regex.Replace(r.ContentHtml, "<[^>]+>", " ").Trim();
            }
            await db.SaveChangesAsync(ct);
            return Results.NoContent();
        });

        pg.MapDelete("/{pgid:guid}", async (string slug, Guid pid, Guid pgid, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            await Modules.Work.ProjectAccess.RequireWriteAsync(db, slug, pid, me.RequiredUserId, ct);
            var page = await db.Set<Page>().FirstOrDefaultAsync(x => x.Id == pgid && x.ProjectId == pid, ct) ?? throw ApiException.NotFound();
            page.DeletedAt = DateTimeOffset.UtcNow;
            await db.SaveChangesAsync(ct);
            return Results.NoContent();
        });

        pg.MapGet("/{pgid:guid}/versions", async (string slug, Guid pid, Guid pgid, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            await Modules.Work.ProjectAccess.RequireReadAsync(db, slug, pid, me.RequiredUserId, ct);
            return Results.Ok(await db.Set<PageVersion>().Where(v => v.PageId == pgid).OrderByDescending(v => v.CreatedAt).Take(20)
                .Select(v => new { v.Id, v.Html, v.SavedBy, v.CreatedAt }).ToListAsync(ct));
        });

        // ---------- intake ----------
        var ig = root.MapGroup("/api/v1/workspaces/{slug}/projects/{pid:guid}/intake").WithTags("Intake").RequireAuthorization();

        ig.MapGet("/", async (string slug, Guid pid, string? status, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var (_, p, _, _) = await Modules.Work.ProjectAccess.RequireReadAsync(db, slug, pid, me.RequiredUserId, ct);
            var q = db.Set<IntakeItem>().Where(i => i.ProjectId == p.Id);
            if (Enum.TryParse<IntakeStatus>(status, true, out var st)) q = q.Where(i => i.Status == st);
            return Results.Ok(await q.OrderByDescending(i => i.CreatedAt).Take(200).Select(i => new
            { i.Id, i.Sequence, i.Title, i.DescriptionText, status = i.Status.ToString(), i.Priority, i.CreatedByEmail, i.AcceptedItemId, i.CreatedAt }).ToListAsync(ct));
        });

        ig.MapPost("/", async (string slug, Guid pid, IntakeCreateRequest r, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var (_, p, _, _) = await Modules.Work.ProjectAccess.RequireReadAsync(db, slug, pid, me.RequiredUserId, ct);
            if (!p.IntakeEnabled) throw ApiException.BadRequest("Intake đang tắt cho project này.");
            new Validation().Required(r.Title, "title", "Tiêu đề", 255, 2).ThrowIfInvalid();
            var max = await db.Set<IntakeItem>().Where(i => i.ProjectId == p.Id).MaxAsync(i => (int?)i.Sequence, ct) ?? 0;
            var item = new IntakeItem
            {
                ProjectId = p.Id, WorkspaceId = p.WorkspaceId, Sequence = max + 1, Title = r.Title.Trim(),
                DescriptionHtml = r.DescriptionHtml ?? "", Priority = r.Priority ?? "None",
                CreatedByUserId = me.RequiredUserId,
            };
            db.Add(item);
            await db.SaveChangesAsync(ct);
            return Results.Created("", new { item.Id, item.Sequence });
        });

        ig.MapPatch("/{iid:guid}", async (string slug, Guid pid, Guid iid, IntakeUpdateRequest r, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            await Modules.Work.ProjectAccess.RequireWriteAsync(db, slug, pid, me.RequiredUserId, ct);
            var item = await db.Set<IntakeItem>().FirstOrDefaultAsync(i => i.Id == iid && i.ProjectId == pid, ct) ?? throw ApiException.NotFound();
            if (r.Title is not null) item.Title = r.Title.Trim();
            if (r.DescriptionHtml is not null) item.DescriptionHtml = r.DescriptionHtml;
            if (r.Priority is not null) item.Priority = r.Priority;
            if (r.Status is not null && Enum.TryParse<IntakeStatus>(r.Status, true, out var st)) item.Status = st;
            await db.SaveChangesAsync(ct);
            return Results.NoContent();
        });

        ig.MapPost("/{iid:guid}/accept", async (string slug, Guid pid, Guid iid, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var uid = me.RequiredUserId;
            var (_, p, _, _) = await Modules.Work.ProjectAccess.RequireWriteAsync(db, slug, pid, uid, ct);
            var item = await db.Set<IntakeItem>().FirstOrDefaultAsync(i => i.Id == iid && i.ProjectId == pid, ct) ?? throw ApiException.NotFound();
            if (item.Status != IntakeStatus.Pending) throw ApiException.BadRequest("Yêu cầu này đã được xử lý.");
            var stateId = await db.Set<Modules.Work.WorkflowState>().Where(s => s.ProjectId == p.Id).OrderBy(s => s.Position).Select(s => s.Id).FirstOrDefaultAsync(ct);
            var seq = await Modules.Work.ItemSeq.NextAsync(db, p.Id, ct);
            var wi = new Modules.Work.WorkItem
            {
                ProjectId = p.Id, WorkspaceId = p.WorkspaceId, Sequence = seq, Title = item.Title,
                DescriptionHtml = item.DescriptionHtml, StateId = stateId, CreatedBy = uid,
                Priority = Enum.TryParse<Modules.Work.Priority>(item.Priority, true, out var pri) ? pri : Modules.Work.Priority.None,
            };
            db.Add(wi);
            item.Status = IntakeStatus.Accepted;
            item.AcceptedItemId = wi.Id;
            await db.SaveChangesAsync(ct);
            return Results.Ok(new { itemId = wi.Id, wi.Sequence });
        });
    }
}
