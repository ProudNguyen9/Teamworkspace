using System.Text.Json;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;
using TeamWorkspace.Modules.Workspaces;
using TeamWorkspace.SharedKernel;

namespace TeamWorkspace.Modules.Work;

public sealed record InitiativeRequest(string? Name = null, string? DescriptionHtml = null, Guid? OwnerId = null, string? Status = null, DateOnly? TargetDate = null);
public sealed record InitiativeProjectProgress(Guid ProjectId, string Name, string Key, string Color, string Icon, int Total, int Done);
public sealed record InitiativeDto(Guid Id, string Name, string DescriptionHtml, Guid? OwnerId, string? OwnerName, string Status,
    DateOnly? TargetDate, int TotalItems, int DoneItems, List<Guid> ProjectIds, DateTimeOffset CreatedAt);
public sealed record InitiativeDetailResponse(InitiativeDto Initiative, List<InitiativeProjectProgress> Projects);
public sealed record InitiativeProjectsRequest(List<Guid> ProjectIds);

public sealed record TeamspaceRequest(string? Name = null, string? Description = null, string? Icon = null, string? Color = null, List<Guid>? ProjectIds = null);
public sealed record TeamspaceDto(Guid Id, string Name, string Description, string Icon, string Color, int Position, int ProjectCount, int TotalItems, int DoneItems, DateTimeOffset CreatedAt);
public sealed record TeamspaceDetailResponse(TeamspaceDto Teamspace, List<InitiativeProjectProgress> Projects);

public sealed record DashboardRequest(string? Name = null, string? LayoutJson = null, bool? IsShared = null);
public sealed record DashboardDto(Guid Id, string Name, string LayoutJson, Guid OwnerId, string OwnerName, bool IsShared, DateTimeOffset UpdatedAt, DateTimeOffset CreatedAt);

public sealed partial class WorkModule
{
    public void MapCrossProjectEndpoints(IEndpointRouteBuilder root)
    {
        var g = root.MapGroup("/api/v1/workspaces/{slug}").WithTags("CrossProject").RequireAuthorization();

        // ---------- initiatives (mục tiêu liên dự án) ----------
        g.MapGet("/initiatives", async (string slug, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var uid = me.RequiredUserId;
            var (ws, _) = await WsAccess.RequireAsync(db, slug, uid, WsRole.Guest, ct);
            var rows = await db.Set<Initiative>().Where(i => i.WorkspaceId == ws.Id).OrderByDescending(i => i.CreatedAt).ToListAsync(ct);
            var result = new List<InitiativeDto>();
            foreach (var i in rows) result.Add(await ToInitiativeDto(i, db, ct));
            return TypedResults.Ok(result);
        });

        g.MapPost("/initiatives", async (string slug, InitiativeRequest r, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var uid = me.RequiredUserId;
            var (ws, _) = await WsAccess.RequireAsync(db, slug, uid, WsRole.Member, ct);
            var v = new Validation().Required(r.Name, "name", "Tên mục tiêu", 150, 2);
            if (r.Status is not null && !Enum.TryParse<InitiativeStatus>(r.Status, true, out _)) v.Add("status", "Trạng thái không hợp lệ.");
            v.ThrowIfInvalid();
            var i = new Initiative
            {
                WorkspaceId = ws.Id, Name = r.Name!.Trim(), DescriptionHtml = r.DescriptionHtml ?? "",
                OwnerId = r.OwnerId, TargetDate = r.TargetDate,
                Status = Enum.TryParse<InitiativeStatus>(r.Status, true, out var st) ? st : InitiativeStatus.Planned,
            };
            db.Add(i);
            await db.SaveChangesAsync(ct);
            return TypedResults.Created("", await ToInitiativeDto(i, db, ct));
        });

        g.MapGet("/initiatives/{iid:guid}", async (string slug, Guid iid, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var uid = me.RequiredUserId;
            var (ws, _) = await WsAccess.RequireAsync(db, slug, uid, WsRole.Guest, ct);
            var i = await db.Set<Initiative>().FirstOrDefaultAsync(x => x.Id == iid && x.WorkspaceId == ws.Id, ct) ?? throw ApiException.NotFound();
            return TypedResults.Ok(new InitiativeDetailResponse(await ToInitiativeDto(i, db, ct), await PerProjectProgress(db, await LinkedProjectIds(db, i.Id, ct), ct)));
        });

        g.MapPatch("/initiatives/{iid:guid}", async (string slug, Guid iid, InitiativeRequest r, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var uid = me.RequiredUserId;
            var (ws, _) = await WsAccess.RequireAsync(db, slug, uid, WsRole.Member, ct);
            var i = await db.Set<Initiative>().FirstOrDefaultAsync(x => x.Id == iid && x.WorkspaceId == ws.Id, ct) ?? throw ApiException.NotFound();
            if (r.Name is not null) { new Validation().Required(r.Name, "name", "Tên mục tiêu", 150, 2).ThrowIfInvalid(); i.Name = r.Name.Trim(); }
            if (r.DescriptionHtml is not null) i.DescriptionHtml = r.DescriptionHtml;
            if (r.OwnerId is not null) i.OwnerId = r.OwnerId == Guid.Empty ? null : r.OwnerId;
            if (r.TargetDate is not null) i.TargetDate = r.TargetDate;
            if (r.Status is not null && Enum.TryParse<InitiativeStatus>(r.Status, true, out var st)) i.Status = st;
            await db.SaveChangesAsync(ct);
            return TypedResults.Ok(await ToInitiativeDto(i, db, ct));
        });

        g.MapDelete("/initiatives/{iid:guid}", async (string slug, Guid iid, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var uid = me.RequiredUserId;
            var (ws, _) = await WsAccess.RequireAsync(db, slug, uid, WsRole.Member, ct);
            var i = await db.Set<Initiative>().FirstOrDefaultAsync(x => x.Id == iid && x.WorkspaceId == ws.Id, ct) ?? throw ApiException.NotFound();
            db.RemoveRange(await db.Set<InitiativeProject>().Where(x => x.InitiativeId == iid).ToListAsync(ct));
            i.DeletedAt = DateTimeOffset.UtcNow;
            await db.SaveChangesAsync(ct);
            return TypedResults.NoContent();
        });

        // gắn/gỡ project khỏi mục tiêu
        g.MapPut("/initiatives/{iid:guid}/projects", async (string slug, Guid iid, InitiativeProjectsRequest r, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var uid = me.RequiredUserId;
            var (ws, _) = await WsAccess.RequireAsync(db, slug, uid, WsRole.Member, ct);
            var i = await db.Set<Initiative>().FirstOrDefaultAsync(x => x.Id == iid && x.WorkspaceId == ws.Id, ct) ?? throw ApiException.NotFound();
            var valid = await db.Set<Project>().Where(p => p.WorkspaceId == ws.Id && r.ProjectIds.Contains(p.Id)).Select(p => p.Id).ToListAsync(ct);
            db.RemoveRange(await db.Set<InitiativeProject>().Where(x => x.InitiativeId == iid).ToListAsync(ct));
            foreach (var pid in valid.Distinct()) db.Add(new InitiativeProject { InitiativeId = iid, ProjectId = pid });
            await db.SaveChangesAsync(ct);
            return TypedResults.NoContent();
        });

        // ---------- teamspaces (không gian nhóm liên dự án) ----------
        g.MapGet("/teamspaces", async (string slug, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var uid = me.RequiredUserId;
            var (ws, _) = await WsAccess.RequireAsync(db, slug, uid, WsRole.Guest, ct);
            var rows = await db.Set<Teamspace>().Where(t => t.WorkspaceId == ws.Id).OrderBy(t => t.Position).ToListAsync(ct);
            var result = new List<TeamspaceDto>();
            foreach (var t in rows) result.Add(await ToTeamspaceDto(t, db, ct));
            return TypedResults.Ok(result);
        });

        g.MapPost("/teamspaces", async (string slug, TeamspaceRequest r, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var uid = me.RequiredUserId;
            var (ws, _) = await WsAccess.RequireAsync(db, slug, uid, WsRole.Member, ct);
            new Validation().Required(r.Name, "name", "Tên không gian nhóm", 120, 2).ThrowIfInvalid();
            var max = await db.Set<Teamspace>().Where(t => t.WorkspaceId == ws.Id).MaxAsync(t => (int?)t.Position, ct) ?? 0;
            var t = new Teamspace { WorkspaceId = ws.Id, Name = r.Name!.Trim(), Description = r.Description?.Trim() ?? "", Icon = r.Icon ?? "layers", Color = r.Color ?? "#ab1f24", Position = max + 1000 };
            db.Add(t);
            await db.SaveChangesAsync(ct);
            if (r.ProjectIds is { Count: > 0 })
            {
                var valid = await db.Set<Project>().Where(p => p.WorkspaceId == ws.Id && r.ProjectIds.Contains(p.Id)).Select(p => p.Id).ToListAsync(ct);
                foreach (var pid in valid.Distinct()) db.Add(new TeamspaceProject { TeamspaceId = t.Id, ProjectId = pid });
                await db.SaveChangesAsync(ct);
            }
            return TypedResults.Created("", await ToTeamspaceDto(t, db, ct));
        });

        g.MapGet("/teamspaces/{tid:guid}", async (string slug, Guid tid, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var uid = me.RequiredUserId;
            var (ws, _) = await WsAccess.RequireAsync(db, slug, uid, WsRole.Guest, ct);
            var t = await db.Set<Teamspace>().FirstOrDefaultAsync(x => x.Id == tid && x.WorkspaceId == ws.Id, ct) ?? throw ApiException.NotFound();
            var projectIds = await db.Set<TeamspaceProject>().Where(x => x.TeamspaceId == tid).Select(x => x.ProjectId).ToListAsync(ct);
            return TypedResults.Ok(new TeamspaceDetailResponse(await ToTeamspaceDto(t, db, ct), await PerProjectProgress(db, projectIds, ct)));
        });

        g.MapPatch("/teamspaces/{tid:guid}", async (string slug, Guid tid, TeamspaceRequest r, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var uid = me.RequiredUserId;
            var (ws, _) = await WsAccess.RequireAsync(db, slug, uid, WsRole.Member, ct);
            var t = await db.Set<Teamspace>().FirstOrDefaultAsync(x => x.Id == tid && x.WorkspaceId == ws.Id, ct) ?? throw ApiException.NotFound();
            if (r.Name is not null) { new Validation().Required(r.Name, "name", "Tên không gian nhóm", 120, 2).ThrowIfInvalid(); t.Name = r.Name.Trim(); }
            if (r.Description is not null) t.Description = r.Description;
            if (r.Icon is not null) t.Icon = r.Icon;
            if (r.Color is not null) t.Color = r.Color;
            if (r.ProjectIds is not null)
            {
                var valid = await db.Set<Project>().Where(p => p.WorkspaceId == ws.Id && r.ProjectIds.Contains(p.Id)).Select(p => p.Id).ToListAsync(ct);
                db.RemoveRange(await db.Set<TeamspaceProject>().Where(x => x.TeamspaceId == tid).ToListAsync(ct));
                foreach (var pid in valid.Distinct()) db.Add(new TeamspaceProject { TeamspaceId = tid, ProjectId = pid });
            }
            await db.SaveChangesAsync(ct);
            return TypedResults.Ok(await ToTeamspaceDto(t, db, ct));
        });

        g.MapDelete("/teamspaces/{tid:guid}", async (string slug, Guid tid, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var uid = me.RequiredUserId;
            var (ws, _) = await WsAccess.RequireAsync(db, slug, uid, WsRole.Member, ct);
            var t = await db.Set<Teamspace>().FirstOrDefaultAsync(x => x.Id == tid && x.WorkspaceId == ws.Id, ct) ?? throw ApiException.NotFound();
            db.RemoveRange(await db.Set<TeamspaceProject>().Where(x => x.TeamspaceId == tid).ToListAsync(ct));
            t.DeletedAt = DateTimeOffset.UtcNow;
            await db.SaveChangesAsync(ct);
            return TypedResults.NoContent();
        });

        // ---------- dashboards tùy chỉnh ----------
        g.MapGet("/dashboards", async (string slug, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var uid = me.RequiredUserId;
            var (ws, _) = await WsAccess.RequireAsync(db, slug, uid, WsRole.Guest, ct);
            var rows = await db.Set<Dashboard>().Where(d => d.WorkspaceId == ws.Id && (d.IsShared || d.OwnerId == uid)).OrderBy(d => d.Name).ToListAsync(ct);
            var owners = await db.Set<Modules.Identity.User>().Where(u => rows.Select(r => r.OwnerId).Contains(u.Id)).ToDictionaryAsync(u => u.Id, u => u.DisplayName, ct);
            return TypedResults.Ok(rows.Select(d => new DashboardDto(d.Id, d.Name, d.LayoutJson, d.OwnerId,
                owners.TryGetValue(d.OwnerId, out var n) ? n : "?", d.IsShared, d.UpdatedAt, d.CreatedAt)));
        });

        g.MapPost("/dashboards", async (string slug, DashboardRequest r, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var uid = me.RequiredUserId;
            var (ws, _) = await WsAccess.RequireAsync(db, slug, uid, WsRole.Member, ct);
            var v = new Validation().Required(r.Name, "name", "Tên dashboard", 100, 1);
            var layout = r.LayoutJson ?? "[]";
            try { JsonDocument.Parse(layout); } catch { v.Add("layoutJson", "Bố cục không phải JSON."); }
            v.ThrowIfInvalid();
            var d = new Dashboard { WorkspaceId = ws.Id, Name = r.Name!.Trim(), LayoutJson = layout, OwnerId = uid, IsShared = r.IsShared == true };
            db.Add(d);
            await db.SaveChangesAsync(ct);
            return TypedResults.Created("", d.Id);
        });

        g.MapPatch("/dashboards/{did:guid}", async (string slug, Guid did, DashboardRequest r, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var uid = me.RequiredUserId;
            var (ws, wsm) = await WsAccess.RequireAsync(db, slug, uid, WsRole.Member, ct);
            var d = await db.Set<Dashboard>().FirstOrDefaultAsync(x => x.Id == did && x.WorkspaceId == ws.Id, ct) ?? throw ApiException.NotFound();
            if (d.OwnerId != uid && wsm.Role is not (WsRole.Owner or WsRole.Admin)) throw ApiException.Forbidden("Chỉ chủ dashboard (hoặc admin) mới được sửa.");
            if (r.Name is not null) { new Validation().Required(r.Name, "name", "Tên dashboard", 100, 1).ThrowIfInvalid(); d.Name = r.Name.Trim(); }
            if (r.LayoutJson is not null) { try { JsonDocument.Parse(r.LayoutJson); d.LayoutJson = r.LayoutJson; } catch { throw ApiException.BadRequest("Bố cục không phải JSON.", "layoutJson"); } }
            if (r.IsShared is not null) d.IsShared = r.IsShared.Value;
            await db.SaveChangesAsync(ct);
            return TypedResults.NoContent();
        });

        g.MapDelete("/dashboards/{did:guid}", async (string slug, Guid did, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var uid = me.RequiredUserId;
            var (ws, wsm) = await WsAccess.RequireAsync(db, slug, uid, WsRole.Member, ct);
            var d = await db.Set<Dashboard>().FirstOrDefaultAsync(x => x.Id == did && x.WorkspaceId == ws.Id, ct) ?? throw ApiException.NotFound();
            if (d.OwnerId != uid && wsm.Role is not (WsRole.Owner or WsRole.Admin)) throw ApiException.Forbidden("Chỉ chủ dashboard (hoặc admin) mới được xóa.");
            d.DeletedAt = DateTimeOffset.UtcNow;
            await db.SaveChangesAsync(ct);
            return TypedResults.NoContent();
        });
    }

    private static async Task<List<Guid>> LinkedProjectIds(TwDbContext db, Guid initiativeId, CancellationToken ct) =>
        await db.Set<InitiativeProject>().Where(x => x.InitiativeId == initiativeId).Select(x => x.ProjectId).ToListAsync(ct);

    /// <summary>Tiến độ từng project: tổng item và số item ở nhóm trạng thái đã xong.</summary>
    private static async Task<List<InitiativeProjectProgress>> PerProjectProgress(TwDbContext db, List<Guid> projectIds, CancellationToken ct)
    {
        if (projectIds.Count == 0) return [];
        var projects = await db.Set<Project>().Where(p => projectIds.Contains(p.Id))
            .Select(p => new { p.Id, p.Name, p.Key, p.Color, p.Icon }).ToListAsync(ct);
        var doneIds = await db.Set<WorkflowState>().Where(s => projectIds.Contains(s.ProjectId) && WorkflowGuard.DoneGroups.Contains(s.Group))
            .Select(s => s.Id).ToListAsync(ct);
        var rows = await db.Set<WorkItem>().Where(i => projectIds.Contains(i.ProjectId) && i.ArchivedAt == null && !i.IsDraft)
            .Select(i => new { i.ProjectId, i.StateId }).ToListAsync(ct);
        return projects.Select(p =>
        {
            var pi = rows.Where(x => x.ProjectId == p.Id).ToList();
            return new InitiativeProjectProgress(p.Id, p.Name, p.Key, p.Color, p.Icon, pi.Count, pi.Count(x => doneIds.Contains(x.StateId)));
        }).ToList();
    }

    private static async Task<InitiativeDto> ToInitiativeDto(Initiative i, TwDbContext db, CancellationToken ct)
    {
        var projectIds = await LinkedProjectIds(db, i.Id, ct);
        var prog = await PerProjectProgress(db, projectIds, ct);
        var owner = i.OwnerId is null ? null : (await db.Set<Modules.Identity.User>().FirstOrDefaultAsync(u => u.Id == i.OwnerId, ct))?.DisplayName;
        return new InitiativeDto(i.Id, i.Name, i.DescriptionHtml, i.OwnerId, owner, i.Status.ToString(), i.TargetDate,
            prog.Sum(x => x.Total), prog.Sum(x => x.Done), projectIds, i.CreatedAt);
    }

    private static async Task<TeamspaceDto> ToTeamspaceDto(Teamspace t, TwDbContext db, CancellationToken ct)
    {
        var projectIds = await db.Set<TeamspaceProject>().Where(x => x.TeamspaceId == t.Id).Select(x => x.ProjectId).ToListAsync(ct);
        var prog = await PerProjectProgress(db, projectIds, ct);
        return new TeamspaceDto(t.Id, t.Name, t.Description, t.Icon, t.Color, t.Position, projectIds.Count, prog.Sum(x => x.Total), prog.Sum(x => x.Done), t.CreatedAt);
    }
}
