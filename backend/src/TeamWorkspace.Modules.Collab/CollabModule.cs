using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using TeamWorkspace.Modules.Workspaces;
using TeamWorkspace.SharedKernel;

namespace TeamWorkspace.Modules.Collab;

public sealed record FavoriteRequest(string TargetType, Guid TargetId, Guid? FolderId = null);
public sealed record FolderRequest(string Name);
public sealed record FavoriteMoveRequest(Guid? FolderId);
public sealed record RecentRequest(string TargetType, Guid TargetId);
public sealed record QuickLinkRequest(string Title, string Url);
public sealed record StickyRequest(string Title, string? ContentHtml = null, string? Color = null);
public sealed record PrefsRequest(bool ItemAssigned, bool CommentOnSubscribed, bool Invites, bool Mentions, bool EmailNotifications);
public sealed record PrefValueRequest(string ValueJson);
public sealed record PageRequest(string? Title = null, string? ContentHtml = null, Guid? ParentId = null, bool? IsLocked = null);
public sealed record PageCollabStateRequest(byte[] CollabState, int BaseRevision, string ContentHtml, bool CreateVersion = false);
public sealed record WikiPageSearchResult(Guid Id, string Title, Guid ProjectId, string ProjectName, string ProjectKey);
public sealed record PageDetailResponse(Guid Id, string Title, string ContentHtml, Guid? ParentId, bool IsLocked, Guid? ShareId, DateTimeOffset UpdatedAt, byte[]? CollabState, int CollabRevision, DateTimeOffset? CollabUpdatedAt = null);
public sealed record IntakeCreateRequest(string Title, string? DescriptionHtml = null, string? Priority = null, string? Email = null);
public sealed record IntakeUpdateRequest(string? Title = null, string? DescriptionHtml = null, string? Priority = null, string? Status = null);

// ---- Response DTOs (OpenAPI typed contracts) ----
public sealed record IntakeItemResponse(Guid Id, int Sequence, string Title, string? DescriptionText, string Status, string Priority, string? CreatedByEmail, Guid? AcceptedItemId, DateTimeOffset CreatedAt);
public sealed record IntakeInboxItemResponse(Guid Id, int Sequence, string Title, string? DescriptionText, string Status, string Priority, string? CreatedByEmail, Guid? AcceptedItemId, DateTimeOffset CreatedAt,
    Guid ProjectId, string ProjectName, string ProjectKey, string ProjectColor);
public sealed record FavoriteDetailResponse(string Name, string Key, string Icon, string Color, Guid? ProjectId = null);
public sealed record FavoriteResponse(Guid Id, string TargetType, Guid TargetId, Guid? FolderId, FavoriteDetailResponse? Detail);
public sealed record FavoriteStateResponse(bool Favorited);
public sealed record FavoriteFolderResponse(Guid Id, string Name);
public sealed record RecentDetailResponse(string Name, string Key, string Icon, string Color, string Url);
public sealed record RecentResponse(string TargetType, Guid TargetId, DateTimeOffset VisitedAt, RecentDetailResponse? Detail);
public sealed record QuickLinkResponse(Guid Id, string Title, string Url);
public sealed record StickyResponse(Guid Id, string Title, string? ContentHtml, string Color, double Position, DateTimeOffset UpdatedAt);
public sealed record HomeStatsResponse(int Assigned, int Created, int Completed);
public sealed record HomeItemResponse(Guid Id, string Title, DateOnly? DueDate, string Priority, string Key, Guid ProjectId);
public sealed record HomeResponse(HomeStatsResponse Stats, IEnumerable<HomeItemResponse> MyItems);
public sealed record PreferenceValueResponse(string Key, string ValueJson);
public sealed record NotificationItemResponse(Guid Id, string Kind, string Title, string? Body, string? Url, bool Read, DateTimeOffset CreatedAt);
public sealed record NotificationListResponse(int Total, IEnumerable<NotificationItemResponse> Items);
public sealed record UnreadCountResponse(int Count);
public sealed record MarkAllReadResponse(int Marked);
public sealed record PageSummaryResponse(Guid Id, string Title, Guid? ParentId, double Position, DateTimeOffset UpdatedAt);
public sealed record CollabStateSaveResponse(int Revision, DateTimeOffset? UpdatedAt);
public sealed record PageShareResponse(Guid? ShareId, bool Enabled);
public sealed record PublicPageResponse(string Title, string ContentHtml, DateTimeOffset UpdatedAt, string ProjectName, string WorkspaceName);
public sealed record PageVersionResponse(Guid Id, string Html, Guid? SavedBy, DateTimeOffset CreatedAt, string? SavedByName = null, string? SavedByAvatar = null);
public sealed record IntakeCreatedResponse(Guid Id, int Sequence);
public sealed record IntakeAcceptedResponse(Guid ItemId, int Sequence);

public sealed class PageRealtimeAccess(TwDbContext db) : IPageRealtimeAccess
{
    public async Task<bool> CanAccessPageAsync(Guid userId, Guid pageId, CancellationToken ct)
    {
        var page = await db.Set<Page>().Where(x => x.Id == pageId && x.DeletedAt == null)
            .Select(x => new { x.ProjectId, x.WorkspaceId }).FirstOrDefaultAsync(ct);
        if (page is null) return false;
        var wsm = await db.Set<WorkspaceMember>().FirstOrDefaultAsync(x => x.WorkspaceId == page.WorkspaceId && x.UserId == userId && x.DeletedAt == null, ct);
        if (wsm is null) return false;
        if (wsm.Role is WsRole.Owner or WsRole.Admin) return true;
        var project = await db.Set<Modules.Work.Project>().Where(x => x.Id == page.ProjectId)
            .Select(x => new { x.Network }).FirstOrDefaultAsync(ct);
        if (project is null) return false;
        if (project.Network == Modules.Work.ProjectNetwork.Workspace) return true;
        return await db.Set<ProjectMember>().AnyAsync(x => x.ProjectId == page.ProjectId && x.UserId == userId && x.DeletedAt == null, ct);
    }
}

public sealed partial class CollabModule : IModule
{
    public string Name => "Collab";

    public void ConfigureServices(IServiceCollection services, IConfiguration config)
    {
        services.AddScoped<IEventHandler<WorkItemEvent>, NotificationHandlers>();
        services.AddScoped<IEventHandler<CommentEvent>, NotificationHandlers>();
        services.AddScoped<IEventHandler<WorkspaceInviteEvent>, NotificationHandlers>();
        services.AddScoped<IPageRealtimeAccess, PageRealtimeAccess>();
    }

    public void ConfigureModel(ModelBuilder model)
    {
        model.Entity<Favorite>(e => e.HasIndex(f => new { f.UserId, f.TargetType, f.TargetId }).IsUnique());
        model.Entity<RecentVisit>(e => e.HasIndex(r => new { r.UserId, r.VisitedAt }));
        model.Entity<Notification>(e => e.HasIndex(n => new { n.UserId, n.CreatedAt }));
        model.Entity<NotificationPreference>(e => e.HasIndex(n => n.UserId).IsUnique());
        model.Entity<UserPreference>(e => e.HasIndex(u => new { u.UserId, u.Key }).IsUnique());
        model.Entity<Page>(e =>
        {
            e.HasIndex(p => new { p.ProjectId, p.Position });
            e.HasIndex(p => p.ShareId).IsUnique().HasFilter("[ShareId] IS NOT NULL");
        });
        model.Entity<IntakeItem>(e => e.HasIndex(i => new { i.ProjectId, i.Status }));
    }

    public void MapEndpoints(IEndpointRouteBuilder root)
    {
        var ws = root.MapGroup("/api/v1/workspaces/{slug}").WithTags("Collab").RequireAuthorization();

        // ---------- workspace intake inbox (tổng hợp yêu cầu chờ duyệt của các project user được xem) ----------
        ws.MapGet("/intake-inbox", async (string slug, string? status, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var uid = me.RequiredUserId;
            var (w, wsm) = await WsAccess.RequireAsync(db, slug, uid, WsRole.Guest, ct);
            var memberProjectIds = (await db.Set<ProjectMember>().Where(m => m.UserId == uid).Select(m => m.ProjectId).ToListAsync(ct)).ToHashSet();
            var wsAdmin = wsm.Role is WsRole.Owner or WsRole.Admin;
            var projects = (await db.Set<Modules.Work.Project>().Where(p => p.WorkspaceId == w.Id && p.IntakeEnabled)
                .Select(p => new { p.Id, p.Name, p.Key, p.Color, p.Network }).ToListAsync(ct))
                .Where(p => wsAdmin || p.Network == Modules.Work.ProjectNetwork.Workspace || memberProjectIds.Contains(p.Id))
                .ToList();
            var projectIds = projects.Select(p => p.Id).ToHashSet();
            var q = db.Set<IntakeItem>().Where(i => projectIds.Contains(i.ProjectId));
            if (Enum.TryParse<IntakeStatus>(status, true, out var st)) q = q.Where(i => i.Status == st);
            var rows = await q.OrderByDescending(i => i.CreatedAt).Take(250).ToListAsync(ct);
            var result = rows.Select(i =>
            {
                var p = projects.FirstOrDefault(x => x.Id == i.ProjectId);
                return new IntakeInboxItemResponse(
                    i.Id, i.Sequence, i.Title, i.DescriptionText, i.Status.ToString(), i.Priority,
                    i.CreatedByEmail, i.AcceptedItemId, i.CreatedAt,
                    i.ProjectId, p?.Name ?? "", p?.Key ?? "", p?.Color ?? "#46505c");
            });
            return TypedResults.Ok(result);
        });

        // ---------- wiki search cho command palette ----------
        ws.MapGet("/search/pages", async (string slug, string q, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var uid = me.RequiredUserId;
            var (w, wsm) = await WsAccess.RequireAsync(db, slug, uid, WsRole.Guest, ct);
            if (string.IsNullOrWhiteSpace(q) || q.Trim().Length < 2) return TypedResults.Ok(new List<WikiPageSearchResult>());
            var readable = await Modules.Work.ProjectAccess.ReadableProjectIdsAsync(db, w.Id, uid, wsm.Role, ct);
            var t = q.Trim().ToLower();
            var rows = await db.Set<Page>().Where(x => x.WorkspaceId == w.Id && readable.Contains(x.ProjectId) && x.DeletedAt == null &&
                    (x.Title.ToLower().Contains(t) || x.ContentText.ToLower().Contains(t)))
                .OrderByDescending(x => x.UpdatedAt).Take(8)
                .Join(db.Set<Modules.Work.Project>(), x => x.ProjectId, pr => pr.Id, (x, pr) => new WikiPageSearchResult(x.Id, x.Title, pr.Id, pr.Name, pr.Key))
                .ToListAsync(ct);
            return TypedResults.Ok(rows);
        });

        // ---------- favorites ----------
        ws.MapGet("/favorites", async (string slug, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var uid = me.RequiredUserId;
            var (w, _) = await WsAccess.RequireAsync(db, slug, uid, WsRole.Guest, ct);
            var rows = await db.Set<Favorite>().Where(f => f.UserId == uid && f.WorkspaceId == w.Id).ToListAsync(ct);
            var result = new List<FavoriteResponse>();
            foreach (var f in rows)
            {
                FavoriteDetailResponse? detail = f.TargetType switch
                {
                    "project" => await db.Set<Modules.Work.Project>().Where(p => p.Id == f.TargetId).Select(p => new FavoriteDetailResponse(p.Name, p.Key, p.Icon, p.Color, p.Id)).FirstOrDefaultAsync(ct),
                    "page" => await db.Set<Page>().Where(p => p.Id == f.TargetId).Select(p => new FavoriteDetailResponse(p.Title, "", "page", "#46505c", p.ProjectId)).FirstOrDefaultAsync(ct),
                    _ => null,
                };
                result.Add(new FavoriteResponse(f.Id, f.TargetType, f.TargetId, f.FolderId, detail));
            }
            return TypedResults.Ok(result);
        });

        ws.MapPost("/favorites", async (string slug, FavoriteRequest r, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var uid = me.RequiredUserId;
            var (w, _) = await WsAccess.RequireAsync(db, slug, uid, WsRole.Guest, ct);
            var existing = await db.Set<Favorite>().FirstOrDefaultAsync(f => f.UserId == uid && f.TargetType == r.TargetType && f.TargetId == r.TargetId, ct);
            if (existing is null) { db.Add(new Favorite { UserId = uid, WorkspaceId = w.Id, TargetType = r.TargetType, TargetId = r.TargetId, FolderId = r.FolderId }); await db.SaveChangesAsync(ct); }
            return TypedResults.Ok(new FavoriteStateResponse(true));
        });

        ws.MapDelete("/favorites", async (string slug, string targetType, Guid targetId, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var uid = me.RequiredUserId;
            await WsAccess.RequireAsync(db, slug, uid, WsRole.Guest, ct);
            var f = await db.Set<Favorite>().FirstOrDefaultAsync(x => x.UserId == uid && x.TargetType == targetType && x.TargetId == targetId, ct);
            if (f is not null) { db.Remove(f); await db.SaveChangesAsync(ct); }
            return TypedResults.Ok(new FavoriteStateResponse(false));
        });

        // chuyển một mục yêu thích vào thư mục (FolderId = null để đưa ra ngoài)
        ws.MapPatch("/favorites/{fid:guid}", async (string slug, Guid fid, FavoriteMoveRequest r, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var uid = me.RequiredUserId;
            var (w, _) = await WsAccess.RequireAsync(db, slug, uid, WsRole.Guest, ct);
            var f = await db.Set<Favorite>().FirstOrDefaultAsync(x => x.Id == fid && x.UserId == uid && x.WorkspaceId == w.Id, ct) ?? throw ApiException.NotFound();
            if (r.FolderId is not null && !await db.Set<FavoriteFolder>().AnyAsync(x => x.Id == r.FolderId && x.UserId == uid && x.WorkspaceId == w.Id, ct))
                throw ApiException.NotFound();
            f.FolderId = r.FolderId;
            await db.SaveChangesAsync(ct);
            return TypedResults.NoContent();
        });

        ws.MapPatch("/favorite-folders/{fid:guid}", async (string slug, Guid fid, FolderRequest r, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var uid = me.RequiredUserId;
            var (w, _) = await WsAccess.RequireAsync(db, slug, uid, WsRole.Guest, ct);
            if (string.IsNullOrWhiteSpace(r.Name)) throw ApiException.BadRequest("Tên thư mục không được để trống.");
            var f = await db.Set<FavoriteFolder>().FirstOrDefaultAsync(x => x.Id == fid && x.UserId == uid && x.WorkspaceId == w.Id, ct) ?? throw ApiException.NotFound();
            f.Name = r.Name.Trim();
            await db.SaveChangesAsync(ct);
            return TypedResults.Ok(new FavoriteFolderResponse(f.Id, f.Name));
        });

        // xóa thư mục: các mục bên trong được giữ lại, chỉ đưa ra ngoài thư mục
        ws.MapDelete("/favorite-folders/{fid:guid}", async (string slug, Guid fid, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var uid = me.RequiredUserId;
            var (w, _) = await WsAccess.RequireAsync(db, slug, uid, WsRole.Guest, ct);
            var f = await db.Set<FavoriteFolder>().FirstOrDefaultAsync(x => x.Id == fid && x.UserId == uid && x.WorkspaceId == w.Id, ct) ?? throw ApiException.NotFound();
            await db.Set<Favorite>().Where(x => x.FolderId == fid).ExecuteUpdateAsync(u => u.SetProperty(x => x.FolderId, (Guid?)null), ct);
            f.DeletedAt = DateTimeOffset.UtcNow;
            await db.SaveChangesAsync(ct);
            return TypedResults.NoContent();
        });

        ws.MapPost("/favorite-folders", async (string slug, FolderRequest r, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var uid = me.RequiredUserId;
            var (w, _) = await WsAccess.RequireAsync(db, slug, uid, WsRole.Guest, ct);
            var f = new FavoriteFolder { WorkspaceId = w.Id, UserId = uid, Name = r.Name.Trim() };
            db.Add(f);
            await db.SaveChangesAsync(ct);
            return TypedResults.Created("", new FavoriteFolderResponse(f.Id, f.Name));
        });

        ws.MapGet("/favorite-folders", async (string slug, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var uid = me.RequiredUserId;
            var (w, _) = await WsAccess.RequireAsync(db, slug, uid, WsRole.Guest, ct);
            return TypedResults.Ok(await db.Set<FavoriteFolder>().Where(f => f.WorkspaceId == w.Id && f.UserId == uid).OrderBy(f => f.Position).Select(f => new FavoriteFolderResponse(f.Id, f.Name)).ToListAsync(ct));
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
            return TypedResults.NoContent();
        });

        ws.MapGet("/recents", async (string slug, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var uid = me.RequiredUserId;
            var (w, _) = await WsAccess.RequireAsync(db, slug, uid, WsRole.Guest, ct);
            // dedupe theo target — POST đã xóa bản cũ nhưng race giữa 2 request đồng thời vẫn có thể tạo trùng
            var rows = (await db.Set<RecentVisit>().Where(x => x.UserId == uid && x.WorkspaceId == w.Id).ToListAsync(ct))
                .GroupBy(x => (x.TargetType, x.TargetId))
                .Select(g => g.OrderByDescending(x => x.VisitedAt).First())
                .OrderByDescending(x => x.VisitedAt)
                .Take(15)
                .ToList();
            var result = new List<RecentResponse>();
            foreach (var r in rows)
            {
                RecentDetailResponse? detail = r.TargetType switch
                {
                    "project" => await db.Set<Modules.Work.Project>().Where(p => p.Id == r.TargetId).Select(p => new RecentDetailResponse(p.Name, p.Key, p.Icon, p.Color, "/" + slug + "/projects/" + p.Id)).FirstOrDefaultAsync(ct),
                    "item" => await (from i in db.Set<Modules.Work.WorkItem>()
                                     join p in db.Set<Modules.Work.Project>() on i.ProjectId equals p.Id
                                     where i.Id == r.TargetId
                                     select new RecentDetailResponse(i.Title, p.Key + "-" + i.Sequence, "item", p.Color, "/" + slug + "/projects/" + p.Id + "/items/" + i.Id)).FirstOrDefaultAsync(ct),
                    "page" => await db.Set<Page>().Where(p => p.Id == r.TargetId).Select(p => new RecentDetailResponse(p.Title, "", "page", "#46505c", "/" + slug + "/projects/" + p.ProjectId + "?tab=pages")).FirstOrDefaultAsync(ct),
                    _ => null,
                };
                if (detail is not null) result.Add(new RecentResponse(r.TargetType, r.TargetId, r.VisitedAt, detail));
            }
            return TypedResults.Ok(result);
        });

        // ---------- quick links ----------
        ws.MapGet("/quick-links", async (string slug, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var (w, _) = await WsAccess.RequireAsync(db, slug, me.RequiredUserId, WsRole.Guest, ct);
            return TypedResults.Ok(await db.Set<QuickLink>().Where(l => l.WorkspaceId == w.Id).OrderBy(l => l.Position).Select(l => new QuickLinkResponse(l.Id, l.Title, l.Url)).ToListAsync(ct));
        });

        ws.MapPost("/quick-links", async (string slug, QuickLinkRequest r, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var (w, _) = await WsAccess.RequireAsync(db, slug, me.RequiredUserId, WsRole.Member, ct);
            var max = await db.Set<QuickLink>().Where(l => l.WorkspaceId == w.Id).MaxAsync(l => (double?)l.Position, ct) ?? 0;
            var l = new QuickLink { WorkspaceId = w.Id, Title = r.Title.Trim(), Url = r.Url.Trim(), Position = max + 1000, CreatedBy = me.RequiredUserId };
            db.Add(l);
            await db.SaveChangesAsync(ct);
            return TypedResults.Created("", new QuickLinkResponse(l.Id, l.Title, l.Url));
        });

        ws.MapDelete("/quick-links/{lid:guid}", async (string slug, Guid lid, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var (w, _) = await WsAccess.RequireAsync(db, slug, me.RequiredUserId, WsRole.Admin, ct);
            var l = await db.Set<QuickLink>().FirstOrDefaultAsync(x => x.Id == lid && x.WorkspaceId == w.Id, ct) ?? throw ApiException.NotFound();
            l.DeletedAt = DateTimeOffset.UtcNow;
            await db.SaveChangesAsync(ct);
            return TypedResults.NoContent();
        });

        // ---------- stickies ----------
        ws.MapGet("/stickies", async (string slug, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var uid = me.RequiredUserId;
            var (w, _) = await WsAccess.RequireAsync(db, slug, uid, WsRole.Guest, ct);
            return TypedResults.Ok(await db.Set<Sticky>().Where(s => s.WorkspaceId == w.Id && s.OwnerId == uid).OrderBy(s => s.Position)
                .Select(s => new StickyResponse(s.Id, s.Title, s.ContentHtml, s.Color, s.Position, s.UpdatedAt)).ToListAsync(ct));
        });

        ws.MapPost("/stickies", async (string slug, StickyRequest r, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var uid = me.RequiredUserId;
            var (w, _) = await WsAccess.RequireAsync(db, slug, uid, WsRole.Guest, ct);
            var max = await db.Set<Sticky>().Where(s => s.WorkspaceId == w.Id && s.OwnerId == uid).MaxAsync(s => (double?)s.Position, ct) ?? 0;
            var s = new Sticky { WorkspaceId = w.Id, OwnerId = uid, Title = r.Title.Trim(), ContentHtml = r.ContentHtml ?? "", Color = r.Color ?? "#fff3cd", Position = max + 1000 };
            db.Add(s);
            await db.SaveChangesAsync(ct);
            return TypedResults.Created("", new StickyResponse(s.Id, s.Title, s.ContentHtml, s.Color, s.Position, s.UpdatedAt));
        });

        ws.MapPatch("/stickies/{sid:guid}", async (string slug, Guid sid, StickyRequest r, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var uid = me.RequiredUserId;
            await WsAccess.RequireAsync(db, slug, uid, WsRole.Guest, ct);
            var s = await db.Set<Sticky>().FirstOrDefaultAsync(x => x.Id == sid && x.OwnerId == uid, ct) ?? throw ApiException.NotFound();
            s.Title = r.Title.Trim(); if (r.ContentHtml is not null) s.ContentHtml = r.ContentHtml; if (r.Color is not null) s.Color = r.Color;
            await db.SaveChangesAsync(ct);
            return TypedResults.NoContent();
        });

        ws.MapDelete("/stickies/{sid:guid}", async (string slug, Guid sid, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var uid = me.RequiredUserId;
            await WsAccess.RequireAsync(db, slug, uid, WsRole.Guest, ct);
            var s = await db.Set<Sticky>().FirstOrDefaultAsync(x => x.Id == sid && x.OwnerId == uid, ct) ?? throw ApiException.NotFound();
            s.DeletedAt = DateTimeOffset.UtcNow;
            await db.SaveChangesAsync(ct);
            return TypedResults.NoContent();
        });

        // ---------- home ----------
        ws.MapGet("/home", async (string slug, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var uid = me.RequiredUserId;
            var (w, wsm) = await WsAccess.RequireAsync(db, slug, uid, WsRole.Guest, ct);
            var readable = await Modules.Work.ProjectAccess.ReadableProjectIdsAsync(db, w.Id, uid, wsm.Role, ct);
            var assignedIds = db.Set<Modules.Work.WorkItemAssignee>().Where(a => a.UserId == uid).Select(a => a.ItemId);
            var myItems = await db.Set<Modules.Work.WorkItem>().Where(i => readable.Contains(i.ProjectId) && i.ArchivedAt == null && assignedIds.Contains(i.Id))
                .OrderBy(i => i.DueDate == null).ThenBy(i => i.DueDate).Take(20)
                .Select(i => new { i.Id, i.Title, i.DueDate, i.ProjectId, i.Priority, i.Sequence }).ToListAsync(ct);
            var createdCount = await db.Set<Modules.Work.WorkItem>().CountAsync(i => readable.Contains(i.ProjectId) && i.CreatedBy == uid && i.ArchivedAt == null, ct);
            var assignedCount = await db.Set<Modules.Work.WorkItem>().CountAsync(i => readable.Contains(i.ProjectId) && i.ArchivedAt == null && assignedIds.Contains(i.Id), ct);
            var doneStates = await db.Set<Modules.Work.WorkflowState>().Where(s => readable.Contains(s.ProjectId) && s.Group == Modules.Work.StateGroup.Completed).Select(s => s.Id).ToListAsync(ct);
            var doneCount = await db.Set<Modules.Work.WorkItem>().CountAsync(i => readable.Contains(i.ProjectId) && i.ArchivedAt == null && assignedIds.Contains(i.Id) && doneStates.Contains(i.StateId), ct);
            var projectIds = myItems.Select(i => i.ProjectId).Distinct().ToList();
            var projects = await db.Set<Modules.Work.Project>().Where(p => projectIds.Contains(p.Id)).ToDictionaryAsync(p => p.Id, p => p.Key, ct);
            return TypedResults.Ok(new HomeResponse(
                new HomeStatsResponse(assignedCount, createdCount, doneCount),
                myItems.Select(i => new HomeItemResponse(i.Id, i.Title, i.DueDate, i.Priority.ToString(), projects.GetValueOrDefault(i.ProjectId) + "-" + i.Sequence, i.ProjectId))));
        });

        // ---------- preferences ----------
        ws.MapGet("/preferences/{key}", async (string slug, string key, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var p = await db.Set<UserPreference>().FirstOrDefaultAsync(x => x.UserId == me.RequiredUserId && x.Key == key, ct);
            return TypedResults.Ok(new PreferenceValueResponse(key, p?.ValueJson ?? "{}"));
        });

        ws.MapPut("/preferences/{key}", async (string slug, string key, PrefValueRequest r, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var uid = me.RequiredUserId;
            var p = await db.Set<UserPreference>().FirstOrDefaultAsync(x => x.UserId == uid && x.Key == key, ct);
            if (p is null) { p = new UserPreference { UserId = uid, Key = key, ValueJson = r.ValueJson }; db.Add(p); }
            else p.ValueJson = r.ValueJson;
            await db.SaveChangesAsync(ct);
            return TypedResults.NoContent();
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
            return TypedResults.Ok(new NotificationListResponse(total, rows.Select(n => new NotificationItemResponse(n.Id, n.Kind, n.Title, n.Body, n.Url, n.ReadAt != null, n.CreatedAt))));
        });

        ng.MapGet("/unread-count", async (ICurrentUser me, TwDbContext db, CancellationToken ct) =>
            TypedResults.Ok(new UnreadCountResponse(await db.Set<Notification>().CountAsync(n => n.UserId == me.RequiredUserId && n.ReadAt == null && n.ArchivedAt == null, ct))));

        ng.MapPost("/{nid:guid}/read", async (Guid nid, bool? unread, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var n = await db.Set<Notification>().FirstOrDefaultAsync(x => x.Id == nid && x.UserId == me.RequiredUserId, ct) ?? throw ApiException.NotFound();
            n.ReadAt = unread == true ? null : DateTimeOffset.UtcNow;
            await db.SaveChangesAsync(ct);
            return TypedResults.NoContent();
        });

        ng.MapPost("/{nid:guid}/archive", async (Guid nid, bool? restore, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var n = await db.Set<Notification>().FirstOrDefaultAsync(x => x.Id == nid && x.UserId == me.RequiredUserId, ct) ?? throw ApiException.NotFound();
            n.ArchivedAt = restore == true ? null : DateTimeOffset.UtcNow;
            await db.SaveChangesAsync(ct);
            return TypedResults.NoContent();
        });

        ng.MapPost("/mark-all-read", async (ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var rows = await db.Set<Notification>().Where(n => n.UserId == me.RequiredUserId && n.ReadAt == null).ToListAsync(ct);
            foreach (var n in rows) n.ReadAt = DateTimeOffset.UtcNow;
            await db.SaveChangesAsync(ct);
            return TypedResults.Ok(new MarkAllReadResponse(rows.Count));
        });

        ng.MapGet("/preferences", async (ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var p = await db.Set<NotificationPreference>().FirstOrDefaultAsync(x => x.UserId == me.RequiredUserId, ct) ?? new NotificationPreference();
            return TypedResults.Ok(p);
        });

        ng.MapPut("/preferences", async (PrefsRequest r, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var uid = me.RequiredUserId;
            var p = await db.Set<NotificationPreference>().FirstOrDefaultAsync(x => x.UserId == uid, ct);
            if (p is null) { p = new NotificationPreference { UserId = uid }; db.Add(p); }
            p.ItemAssigned = r.ItemAssigned; p.CommentOnSubscribed = r.CommentOnSubscribed; p.Invites = r.Invites; p.Mentions = r.Mentions; p.EmailNotifications = r.EmailNotifications;
            await db.SaveChangesAsync(ct);
            return TypedResults.NoContent();
        });

        // ---------- pages ----------
        var pg = root.MapGroup("/api/v1/workspaces/{slug}/projects/{pid:guid}/pages").WithTags("Pages").RequireAuthorization();

        pg.MapGet("/", async (string slug, Guid pid, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var (_, p, _, _) = await Modules.Work.ProjectAccess.RequireReadAsync(db, slug, pid, me.RequiredUserId, ct);
            return TypedResults.Ok(await db.Set<Page>().Where(x => x.ProjectId == p.Id && x.ArchivedAt == null).OrderBy(x => x.Position)
                .Select(x => new PageSummaryResponse(x.Id, x.Title, x.ParentId, x.Position, x.UpdatedAt)).ToListAsync(ct));
        });

        pg.MapPost("/", async (string slug, Guid pid, PageRequest r, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var (_, p, _, _) = await Modules.Work.ProjectAccess.RequireWriteAsync(db, slug, pid, me.RequiredUserId, ct);
            new Validation().Required(r.Title, "title", "Tiêu đề trang", 200, 1).ThrowIfInvalid();
            var max = await db.Set<Page>().Where(x => x.ProjectId == p.Id).MaxAsync(x => (double?)x.Position, ct) ?? 0;
            var page = new Page { ProjectId = p.Id, WorkspaceId = p.WorkspaceId, Title = r.Title!.Trim(), ParentId = r.ParentId, Position = max + 1000 };
            db.Add(page);
            await db.SaveChangesAsync(ct);
            return TypedResults.Created("", new PageSummaryResponse(page.Id, page.Title, page.ParentId, page.Position, page.UpdatedAt));
        });

        pg.MapGet("/{pgid:guid}", async (string slug, Guid pid, Guid pgid, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            await Modules.Work.ProjectAccess.RequireReadAsync(db, slug, pid, me.RequiredUserId, ct);
            var page = await db.Set<Page>().FirstOrDefaultAsync(x => x.Id == pgid && x.ProjectId == pid, ct) ?? throw ApiException.NotFound();
            return TypedResults.Ok(new PageDetailResponse(page.Id, page.Title, page.ContentHtml, page.ParentId, page.IsLocked, page.ShareId, page.UpdatedAt, page.CollabState, page.CollabRevision, page.CollabUpdatedAt));
        });

        pg.MapPatch("/{pgid:guid}", async (string slug, Guid pid, Guid pgid, PageRequest r, ICurrentUser me, TwDbContext db, IRealtimePusher rt, CancellationToken ct) =>
        {
            var uid = me.RequiredUserId;
            await Modules.Work.ProjectAccess.RequireWriteAsync(db, slug, pid, uid, ct);
            var page = await db.Set<Page>().FirstOrDefaultAsync(x => x.Id == pgid && x.ProjectId == pid, ct) ?? throw ApiException.NotFound();
            if (r.IsLocked is not null) page.IsLocked = r.IsLocked.Value;
            var editingContent = r.Title is not null || r.ContentHtml is not null || r.ParentId is not null;
            if (page.IsLocked && editingContent) throw ApiException.BadRequest("Trang đã bị khóa — mở khóa trước khi sửa.");
            if (r.Title is not null) page.Title = r.Title.Trim();
            if (r.ContentHtml is not null && r.ContentHtml != page.ContentHtml)
            {
                db.Add(new PageVersion { PageId = page.Id, Html = page.ContentHtml, Text = page.ContentText, SavedBy = uid });
                page.ContentHtml = SanitizeHtml(r.ContentHtml);
                page.ContentText = System.Text.RegularExpressions.Regex.Replace(page.ContentHtml, "<[^>]+>", " ").Trim();
                // Restore/cập nhật HTML ngoài collaborative editor không thể merge vào Yjs state cũ.
                // Reset state để lần mở editor tiếp theo seed lại từ HTML vừa khôi phục.
                page.CollabState = null;
                page.CollabRevision += 1;
                page.CollabUpdatedAt = DateTimeOffset.UtcNow;
            }
            await db.SaveChangesAsync(ct);
            if (editingContent)
                await rt.PushToGroupAsync("page-" + pgid, "page-content", new { pageId = pgid, title = page.Title, contentHtml = page.ContentHtml, updatedAt = page.UpdatedAt, editorId = uid }, ct);
            return TypedResults.NoContent();
        });

        // Snapshot CRDT của Wiki — server lưu opaque Yjs state; merge xảy ra ở client. Revision tránh autosave cũ ghi đè snapshot mới.
        pg.MapPut("/{pgid:guid}/collab-state", async (string slug, Guid pid, Guid pgid, PageCollabStateRequest r, ICurrentUser me, TwDbContext db, IRealtimePusher rt, CancellationToken ct) =>
        {
            var uid = me.RequiredUserId;
            await Modules.Work.ProjectAccess.RequireWriteAsync(db, slug, pid, uid, ct);
            var page = await db.Set<Page>().FirstOrDefaultAsync(x => x.Id == pgid && x.ProjectId == pid, ct) ?? throw ApiException.NotFound();
            if (page.IsLocked) throw ApiException.BadRequest("Trang đã bị khóa — mở khóa trước khi sửa.");
            if (r.CollabState is null || r.CollabState.Length == 0) throw ApiException.BadRequest("Thiếu trạng thái collaborative.", "collabState");
            if (r.CollabState.Length > 2_000_000) throw ApiException.BadRequest("Trạng thái collaborative quá lớn.", "collabState");
            if ((r.ContentHtml ?? "").Length > 500_000) throw ApiException.BadRequest("Nội dung trang quá lớn.", "contentHtml");
            if (r.BaseRevision != page.CollabRevision)
                throw ApiException.Conflict("Trang vừa được đồng bộ bởi phiên khác. Client cần merge CRDT state rồi thử lại.", "collabRevision");

            var lastVersionAt = await db.Set<PageVersion>().Where(v => v.PageId == page.Id).MaxAsync(v => (DateTimeOffset?)v.CreatedAt, ct);
            page.CollabState = r.CollabState;
            page.CollabRevision += 1;
            page.CollabUpdatedAt = DateTimeOffset.UtcNow;
            var newHtml = SanitizeHtml(r.ContentHtml ?? "");
            var changed = newHtml != page.ContentHtml;
            page.ContentHtml = newHtml;
            page.ContentText = System.Text.RegularExpressions.Regex.Replace(page.ContentHtml, "<[^>]+>", " ").Trim();
            // Lịch sử kiểu Docs: tự lưu mốc mỗi 5 phút khi có thay đổi; "Lưu phiên bản" tạo mốc ngay.
            if (r.CreateVersion || (changed && (lastVersionAt is null || DateTimeOffset.UtcNow - lastVersionAt > TimeSpan.FromMinutes(5))))
                db.Add(new PageVersion { PageId = page.Id, Html = page.ContentHtml, Text = page.ContentText, SavedBy = uid });
            await db.SaveChangesAsync(ct);
            await rt.PushToGroupAsync("page-" + pgid, "page-content", new { pageId = pgid, title = page.Title, contentHtml = page.ContentHtml, updatedAt = page.UpdatedAt, editorId = uid }, ct);
            return TypedResults.Ok(new CollabStateSaveResponse(page.CollabRevision, page.CollabUpdatedAt));
        });

        pg.MapDelete("/{pgid:guid}", async (string slug, Guid pid, Guid pgid, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            await Modules.Work.ProjectAccess.RequireWriteAsync(db, slug, pid, me.RequiredUserId, ct);
            var page = await db.Set<Page>().FirstOrDefaultAsync(x => x.Id == pgid && x.ProjectId == pid, ct) ?? throw ApiException.NotFound();
            page.DeletedAt = DateTimeOffset.UtcNow;
            await db.SaveChangesAsync(ct);
            return TypedResults.NoContent();
        });

        pg.MapPost("/{pgid:guid}/share", async (string slug, Guid pid, Guid pgid, bool? enable, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            await Modules.Work.ProjectAccess.RequireWriteAsync(db, slug, pid, me.RequiredUserId, ct);
            var page = await db.Set<Page>().FirstOrDefaultAsync(x => x.Id == pgid && x.ProjectId == pid, ct) ?? throw ApiException.NotFound();
            if (enable == false) page.ShareId = null;
            else page.ShareId ??= Guid.NewGuid();
            await db.SaveChangesAsync(ct);
            return TypedResults.Ok(new PageShareResponse(page.ShareId, page.ShareId != null));
        });

        // Trang public chỉ-đọc — không cần đăng nhập, truy cập bằng share id ngẫu nhiên khó đoán.
        root.MapGet("/api/v1/public/pages/{shareId:guid}", async (Guid shareId, TwDbContext db, CancellationToken ct) =>
        {
            var page = await db.Set<Page>().FirstOrDefaultAsync(x => x.ShareId == shareId && x.ArchivedAt == null, ct);
            if (page is null) throw ApiException.NotFound("Liên kết chia sẻ không tồn tại hoặc đã bị thu hồi.");
            var project = await db.Set<Modules.Work.Project>().FirstOrDefaultAsync(p => p.Id == page.ProjectId, ct);
            var workspace = await db.Set<Workspace>().FirstOrDefaultAsync(w => w.Id == page.WorkspaceId, ct);
            return TypedResults.Ok(new PublicPageResponse(page.Title, page.ContentHtml, page.UpdatedAt, project?.Name ?? "", workspace?.Name ?? ""));
        }).AllowAnonymous();

        pg.MapGet("/{pgid:guid}/versions", async (string slug, Guid pid, Guid pgid, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            await Modules.Work.ProjectAccess.RequireReadAsync(db, slug, pid, me.RequiredUserId, ct);
            return TypedResults.Ok(await (from v in db.Set<PageVersion>().Where(v => v.PageId == pgid).OrderByDescending(v => v.CreatedAt).Take(60)
                                          join u in db.Set<Modules.Identity.User>() on v.SavedBy equals u.Id into us
                                          from u in us.DefaultIfEmpty()
                                          orderby v.CreatedAt descending
                                          select new PageVersionResponse(v.Id, v.Html, v.SavedBy, v.CreatedAt, u == null ? null : u.DisplayName, u == null ? null : u.AvatarUrl)).ToListAsync(ct));
        });

        // ---------- intake ----------
        var ig = root.MapGroup("/api/v1/workspaces/{slug}/projects/{pid:guid}/intake").WithTags("Intake").RequireAuthorization();

        ig.MapGet("/", async (string slug, Guid pid, string? status, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var (_, p, _, _) = await Modules.Work.ProjectAccess.RequireReadAsync(db, slug, pid, me.RequiredUserId, ct);
            var q = db.Set<IntakeItem>().Where(i => i.ProjectId == p.Id);
            if (Enum.TryParse<IntakeStatus>(status, true, out var st)) q = q.Where(i => i.Status == st);
            return TypedResults.Ok(await q.OrderByDescending(i => i.CreatedAt).Take(200).Select(i => new IntakeItemResponse(
                i.Id, i.Sequence, i.Title, i.DescriptionText, i.Status.ToString(), i.Priority, i.CreatedByEmail, i.AcceptedItemId, i.CreatedAt)).ToListAsync(ct));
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
                DescriptionHtml = SanitizeHtml(r.DescriptionHtml ?? ""), Priority = r.Priority ?? "None",
                CreatedByUserId = me.RequiredUserId,
            };
            db.Add(item);
            await db.SaveChangesAsync(ct);
            return TypedResults.Created("", new IntakeCreatedResponse(item.Id, item.Sequence));
        });

        ig.MapPatch("/{iid:guid}", async (string slug, Guid pid, Guid iid, IntakeUpdateRequest r, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            await Modules.Work.ProjectAccess.RequireWriteAsync(db, slug, pid, me.RequiredUserId, ct);
            var item = await db.Set<IntakeItem>().FirstOrDefaultAsync(i => i.Id == iid && i.ProjectId == pid, ct) ?? throw ApiException.NotFound();
            if (r.Title is not null) item.Title = r.Title.Trim();
            if (r.DescriptionHtml is not null) item.DescriptionHtml = SanitizeHtml(r.DescriptionHtml);
            if (r.Priority is not null) item.Priority = r.Priority;
            if (r.Status is not null && Enum.TryParse<IntakeStatus>(r.Status, true, out var st)) item.Status = st;
            await db.SaveChangesAsync(ct);
            return TypedResults.NoContent();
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
            return TypedResults.Ok(new IntakeAcceptedResponse(wi.Id, wi.Sequence));
        });

        MapPublicIntakeEndpoints(root);
    }

    private static string SanitizeHtml(string html)
    {
        if (string.IsNullOrEmpty(html)) return "";
        var s = System.Text.RegularExpressions.Regex.Replace(html, "<\\s*(script|iframe|object|embed|form)[^>]*>.*?<\\s*/\\s*\\1\\s*>", "", System.Text.RegularExpressions.RegexOptions.IgnoreCase | System.Text.RegularExpressions.RegexOptions.Singleline);
        s = System.Text.RegularExpressions.Regex.Replace(s, "<\\s*(script|iframe|object|embed|form)[^>]*/?>", "", System.Text.RegularExpressions.RegexOptions.IgnoreCase);
        s = System.Text.RegularExpressions.Regex.Replace(s, "\\son\\w+\\s*=\\s*(\"[^\"]*\"|'[^']*'|[^\\s>]+)", "", System.Text.RegularExpressions.RegexOptions.IgnoreCase);
        s = System.Text.RegularExpressions.Regex.Replace(s, "javascript\\s*:", "", System.Text.RegularExpressions.RegexOptions.IgnoreCase);
        return s;
    }
}
