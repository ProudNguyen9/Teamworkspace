using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using TeamWorkspace.SharedKernel;

namespace TeamWorkspace.Modules.Workspaces;

public sealed record SlugCheckResponse(string Slug, bool Available);
public sealed record WorkspaceUpdateResponse(Guid Id, string Name, string Slug, string? Description, string? LogoUrl, string Timezone);
public sealed record InviteRespondResponse(bool Accepted);
public sealed record WorkspaceCreateRequest(string Name, string? Description = null);
public sealed record WorkspaceUpdateRequest(string? Name = null, string? Description = null, string? LogoUrl = null, string? Timezone = null);
public sealed record InviteCreateRequest(string Email, string? Role = null, Guid? ProjectId = null, string? ProjectRole = null);
public sealed record InviteRespondRequest(string Token, bool Accept);
public sealed record MemberRoleRequest(string Role);
public sealed record TeamDto(Guid Id, string Name, string Description, string Color, string Icon, int MemberCount, DateTimeOffset CreatedAt);
public sealed record TeamMemberDto(Guid Id, Guid UserId, string DisplayName, string Email, string? AvatarUrl, string Role);
public sealed record TeamDetailDto(Guid Id, string Name, string Description, string Color, string Icon, TeamMemberDto[] Members, DateTimeOffset CreatedAt);
public sealed record TeamUpsertRequest(string Name, string? Description = null, string? Color = null, string? Icon = null);
public sealed record TeamMemberAddRequest(Guid UserId, string? Role = null);

public sealed record WorkspaceSummary(Guid Id, string Name, string Slug, string? Description, string? LogoUrl, string Role, int MemberCount, int ProjectCount, DateTimeOffset CreatedAt);
public sealed record WorkspaceDetail(Guid Id, string Name, string Slug, string Description, string? LogoUrl, string Timezone, string MyRole, int MemberCount, DateTimeOffset CreatedAt);
public sealed record MemberInfo(Guid Id, Guid UserId, string DisplayName, string Email, string? AvatarUrl, string Role, DateTimeOffset JoinedAt);
public sealed record InviteInfo(Guid Id, string Email, string Role, Guid? ProjectId, string WorkspaceName, string WorkspaceSlug, string InvitedByName, DateTimeOffset CreatedAt, DateTimeOffset ExpiresAt, string Status, string Token);

public sealed partial class WorkspacesModule : IModule
{
    public string Name => "Workspaces";

    public void ConfigureServices(IServiceCollection services, IConfiguration config) { }

    public void ConfigureModel(ModelBuilder model)
    {
        model.Entity<Workspace>(e =>
        {
            e.HasIndex(w => w.Slug).IsUnique();
            e.HasIndex(w => w.SbCompanyId).IsUnique().HasFilter("[SbCompanyId] IS NOT NULL");
        });
        model.Entity<WorkspaceMember>(e =>
        {
            e.HasIndex(m => new { m.WorkspaceId, m.UserId }).IsUnique().HasFilter("[DeletedAt] IS NULL");
            e.HasIndex(m => m.UserId);
        });
        model.Entity<ProjectMember>(e =>
        {
            e.HasIndex(m => new { m.ProjectId, m.UserId }).IsUnique().HasFilter("[DeletedAt] IS NULL");
            e.HasIndex(m => new { m.UserId, m.WorkspaceId });
        });
        model.Entity<Invite>(e => { e.HasIndex(i => i.Token).IsUnique(); e.HasIndex(i => i.Email); });
        model.Entity<Team>(e => e.HasIndex(t => new { t.WorkspaceId, t.Name }).IsUnique().HasFilter("[DeletedAt] IS NULL"));
        model.Entity<TeamMember>(e => { e.HasIndex(m => new { m.TeamId, m.UserId }).IsUnique(); e.HasIndex(m => m.UserId); });
        model.Entity<Initiative>(e => e.HasIndex(i => i.WorkspaceId));
        model.Entity<InitiativeProject>(e => { e.HasIndex(p => new { p.InitiativeId, p.ProjectId }).IsUnique(); e.HasIndex(p => p.ProjectId); });
        model.Entity<Teamspace>(e => e.HasIndex(t => t.WorkspaceId));
        model.Entity<TeamspaceProject>(e => { e.HasIndex(p => new { p.TeamspaceId, p.ProjectId }).IsUnique(); e.HasIndex(p => p.ProjectId); });
        model.Entity<Dashboard>(e => e.HasIndex(d => d.WorkspaceId));
    }

    public void MapEndpoints(IEndpointRouteBuilder root)
    {
        var ws = root.MapGroup("/api/v1/workspaces").WithTags("Workspaces").RequireAuthorization();

        ws.MapPost("/", async (WorkspaceCreateRequest r, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            new Validation().Required(r.Name, "name", "Tên workspace", 120, 2).ThrowIfInvalid();
            var baseSlug = Slugs.Slugify(r.Name);
            var slug = baseSlug;
            for (var i = 2; await db.Set<Workspace>().IgnoreQueryFilters().AnyAsync(w => w.Slug == slug, ct); i++)
                slug = $"{baseSlug}-{i}";

            var uid = me.RequiredUserId;
            var w = new Workspace { Name = r.Name.Trim(), Slug = slug, Description = r.Description?.Trim() ?? "", OwnerId = uid };
            db.Add(w);
            db.Add(new WorkspaceMember { WorkspaceId = w.Id, UserId = uid, Role = WsRole.Owner });
            await db.SaveChangesAsync(ct);
            return TypedResults.Created($"/api/v1/workspaces/{slug}", await SummaryAsync(w, uid, db, ct));
        });

        ws.MapGet("/", async (ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var uid = me.RequiredUserId;
            // tính summary theo lô (3 query) thay vì từng workspace — tránh N+1 khi user thuộc nhiều workspace
            var rows = await (from m in db.Set<WorkspaceMember>()
                              join w in db.Set<Workspace>() on m.WorkspaceId equals w.Id
                              where m.UserId == uid
                              orderby w.Name
                              select new { w.Id, w.Name, w.Slug, w.Description, w.LogoUrl, w.CreatedAt, m.Role }).ToListAsync(ct);
            var ids = rows.Select(r => r.Id).ToList();
            var memberCounts = ids.Count == 0 ? new Dictionary<Guid, int>() : await db.Set<WorkspaceMember>()
                .Where(m => ids.Contains(m.WorkspaceId)).GroupBy(m => m.WorkspaceId)
                .Select(g => new { g.Key, Count = g.Count() }).ToDictionaryAsync(x => x.Key, x => x.Count, ct);
            var projectCounts = ids.Count == 0 ? new Dictionary<Guid, int>() : await db.Set<ProjectMember>()
                .Where(p => ids.Contains(p.WorkspaceId)).Select(p => new { p.WorkspaceId, p.ProjectId }).Distinct()
                .GroupBy(p => p.WorkspaceId).Select(g => new { g.Key, Count = g.Count() }).ToDictionaryAsync(x => x.Key, x => x.Count, ct);
            return TypedResults.Ok(rows.Select(r => new WorkspaceSummary(r.Id, r.Name, r.Slug, r.Description, r.LogoUrl, r.Role.ToString(), memberCounts.GetValueOrDefault(r.Id), projectCounts.GetValueOrDefault(r.Id), r.CreatedAt)).ToList());
        });

        ws.MapGet("/slug-check", async (string slug, TwDbContext db, CancellationToken ct) =>
        {
            var s = Slugs.Slugify(slug);
            return TypedResults.Ok(new SlugCheckResponse(s, !await db.Set<Workspace>().IgnoreQueryFilters().AnyAsync(w => w.Slug == s, ct)));
        });

        ws.MapGet("/{slug}", async (string slug, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var (w, member) = await WsAccess.RequireAsync(db, slug, me.RequiredUserId, WsRole.Guest, ct);
            var count = await db.Set<WorkspaceMember>().CountAsync(m => m.WorkspaceId == w.Id, ct);
            return TypedResults.Ok(new WorkspaceDetail(w.Id, w.Name, w.Slug, w.Description, w.LogoUrl, w.Timezone, member.Role.ToString(), count, w.CreatedAt));
        });

        ws.MapPatch("/{slug}", async (string slug, WorkspaceUpdateRequest r, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var (w, _) = await WsAccess.RequireAsync(db, slug, me.RequiredUserId, WsRole.Admin, ct);
            if (r.Name is not null) { new Validation().Required(r.Name, "name", "Tên workspace", 120, 2).ThrowIfInvalid(); w.Name = r.Name.Trim(); }
            if (r.Description is not null) w.Description = r.Description.Trim();
            if (r.LogoUrl is not null) w.LogoUrl = string.IsNullOrEmpty(r.LogoUrl) ? null : r.LogoUrl;
            if (r.Timezone is not null) w.Timezone = r.Timezone;
            await db.SaveChangesAsync(ct);
            return TypedResults.Ok(new WorkspaceUpdateResponse(w.Id, w.Name, w.Slug, w.Description, w.LogoUrl, w.Timezone));
        });

        ws.MapDelete("/{slug}", async (string slug, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var (w, _) = await WsAccess.RequireAsync(db, slug, me.RequiredUserId, WsRole.Owner, ct);
            w.DeletedAt = DateTimeOffset.UtcNow;
            await db.SaveChangesAsync(ct);
            return TypedResults.NoContent();
        });

        // ---- members ----
        ws.MapGet("/{slug}/members", async (string slug, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var (w, _) = await WsAccess.RequireAsync(db, slug, me.RequiredUserId, WsRole.Guest, ct);
            var rows = await (from m in db.Set<WorkspaceMember>().Where(x => x.WorkspaceId == w.Id)
                              join u in db.Set<Modules.Identity.User>() on m.UserId equals u.Id
                              orderby m.Role descending, u.DisplayName
                              select new MemberInfo(m.Id, u.Id, u.DisplayName, u.Email, u.AvatarUrl, m.Role.ToString(), m.CreatedAt)).ToListAsync(ct);
            return TypedResults.Ok(rows);
        });

        ws.MapPatch("/{slug}/members/{memberId:guid}", async (string slug, Guid memberId, MemberRoleRequest r, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var (w, _) = await WsAccess.RequireAsync(db, slug, me.RequiredUserId, WsRole.Admin, ct);
            var m = await db.Set<WorkspaceMember>().FirstOrDefaultAsync(x => x.Id == memberId && x.WorkspaceId == w.Id, ct)
                ?? throw ApiException.NotFound();
            if (m.Role == WsRole.Owner) throw ApiException.BadRequest("Không thể đổi vai trò của chủ workspace.");
            if (!Enum.TryParse<WsRole>(r.Role, true, out var role) || role == WsRole.Owner) throw ApiException.BadRequest("Vai trò không hợp lệ.", "role");
            m.Role = role;
            await db.SaveChangesAsync(ct);
            return TypedResults.NoContent();
        });

        ws.MapDelete("/{slug}/members/{memberId:guid}", async (string slug, Guid memberId, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var (w, _) = await WsAccess.RequireAsync(db, slug, me.RequiredUserId, WsRole.Admin, ct);
            var m = await db.Set<WorkspaceMember>().FirstOrDefaultAsync(x => x.Id == memberId && x.WorkspaceId == w.Id, ct)
                ?? throw ApiException.NotFound();
            if (m.Role == WsRole.Owner) throw ApiException.BadRequest("Không thể xóa chủ workspace. Hãy chuyển quyền sở hữu trước.");
            m.DeletedAt = DateTimeOffset.UtcNow;
            await db.SaveChangesAsync(ct);
            return TypedResults.NoContent();
        });

        ws.MapPost("/{slug}/leave", async (string slug, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var (w, member) = await WsAccess.RequireAsync(db, slug, me.RequiredUserId, WsRole.Guest, ct);
            if (member.Role == WsRole.Owner) throw ApiException.BadRequest("Chủ workspace không thể rời. Hãy xóa workspace hoặc chuyển quyền sở hữu.");
            member.DeletedAt = DateTimeOffset.UtcNow;
            await db.SaveChangesAsync(ct);
            return TypedResults.NoContent();
        });


        // ---- teams ----
        ws.MapGet("/{slug}/teams", async (string slug, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var (w, _) = await WsAccess.RequireAsync(db, slug, me.RequiredUserId, WsRole.Guest, ct);
            var rows = await db.Set<Team>().Where(t => t.WorkspaceId == w.Id).OrderBy(t => t.Name).ToListAsync(ct);
            var counts = await db.Set<TeamMember>().Where(m => rows.Select(r => r.Id).Contains(m.TeamId))
                .GroupBy(m => m.TeamId).Select(g => new { g.Key, Count = g.Count() }).ToDictionaryAsync(x => x.Key, x => x.Count, ct);
            return TypedResults.Ok(rows.Select(t => new TeamDto(t.Id, t.Name, t.Description, t.Color, t.Icon, counts.GetValueOrDefault(t.Id), t.CreatedAt)).ToArray());
        });

        ws.MapPost("/{slug}/teams", async (string slug, TeamUpsertRequest r, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var (w, _) = await WsAccess.RequireAsync(db, slug, me.RequiredUserId, WsRole.Admin, ct);
            new Validation().Required(r.Name, "name", "Tên team", 80, 2).ThrowIfInvalid();
            var t = new Team { WorkspaceId = w.Id, Name = r.Name.Trim(), Description = r.Description?.Trim() ?? "", Color = r.Color ?? "#AB1F24", Icon = r.Icon?.Trim() ?? "" };
            db.Add(t);
            db.Add(new TeamMember { TeamId = t.Id, UserId = me.RequiredUserId, Role = TeamMemberRole.Lead });
            await db.SaveChangesAsync(ct);
            return TypedResults.Created("/api/v1/workspaces/" + slug + "/teams/" + t.Id, new TeamDto(t.Id, t.Name, t.Description, t.Color, t.Icon, 1, t.CreatedAt));
        });

        ws.MapGet("/{slug}/teams/{tid:guid}", async (string slug, Guid tid, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var (w, _) = await WsAccess.RequireAsync(db, slug, me.RequiredUserId, WsRole.Guest, ct);
            var t = await db.Set<Team>().FirstOrDefaultAsync(x => x.Id == tid && x.WorkspaceId == w.Id, ct) ?? throw ApiException.NotFound();
            var members = await (from m in db.Set<TeamMember>().Where(x => x.TeamId == t.Id)
                                 join u in db.Set<Modules.Identity.User>() on m.UserId equals u.Id
                                 orderby m.Role descending, u.DisplayName
                                 select new TeamMemberDto(m.Id, u.Id, u.DisplayName, u.Email, u.AvatarUrl, m.Role.ToString())).ToListAsync(ct);
            return TypedResults.Ok(new TeamDetailDto(t.Id, t.Name, t.Description, t.Color, t.Icon, members.ToArray(), t.CreatedAt));
        });

        ws.MapPatch("/{slug}/teams/{tid:guid}", async (string slug, Guid tid, TeamUpsertRequest r, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var (w, _) = await WsAccess.RequireAsync(db, slug, me.RequiredUserId, WsRole.Admin, ct);
            var t = await db.Set<Team>().FirstOrDefaultAsync(x => x.Id == tid && x.WorkspaceId == w.Id, ct) ?? throw ApiException.NotFound();
            if (!string.IsNullOrWhiteSpace(r.Name)) { new Validation().Required(r.Name, "name", "Tên team", 80, 2).ThrowIfInvalid(); t.Name = r.Name.Trim(); }
            if (r.Description is not null) t.Description = r.Description.Trim();
            if (r.Color is not null) t.Color = r.Color;
            if (r.Icon is not null) t.Icon = r.Icon.Trim();
            await db.SaveChangesAsync(ct);
            var count = await db.Set<TeamMember>().CountAsync(m => m.TeamId == t.Id, ct);
            return TypedResults.Ok(new TeamDto(t.Id, t.Name, t.Description, t.Color, t.Icon, count, t.CreatedAt));
        });

        ws.MapDelete("/{slug}/teams/{tid:guid}", async (string slug, Guid tid, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var (w, _) = await WsAccess.RequireAsync(db, slug, me.RequiredUserId, WsRole.Admin, ct);
            var t = await db.Set<Team>().FirstOrDefaultAsync(x => x.Id == tid && x.WorkspaceId == w.Id, ct) ?? throw ApiException.NotFound();
            t.DeletedAt = DateTimeOffset.UtcNow;
            await db.SaveChangesAsync(ct);
            return TypedResults.NoContent();
        });

        ws.MapPost("/{slug}/teams/{tid:guid}/members", async (string slug, Guid tid, TeamMemberAddRequest r, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var (w, _) = await WsAccess.RequireAsync(db, slug, me.RequiredUserId, WsRole.Admin, ct);
            var t = await db.Set<Team>().FirstOrDefaultAsync(x => x.Id == tid && x.WorkspaceId == w.Id, ct) ?? throw ApiException.NotFound();
            if (!await db.Set<WorkspaceMember>().AnyAsync(m => m.WorkspaceId == w.Id && m.UserId == r.UserId, ct))
                throw ApiException.BadRequest("Người này chưa là thành viên workspace.");
            if (await db.Set<TeamMember>().AnyAsync(m => m.TeamId == t.Id && m.UserId == r.UserId, ct))
                throw ApiException.BadRequest("Đã có trong team.");
            var role = Enum.TryParse<TeamMemberRole>(r.Role, true, out var rr) ? rr : TeamMemberRole.Member;
            var tm = new TeamMember { TeamId = t.Id, UserId = r.UserId, Role = role };
            db.Add(tm);
            await db.SaveChangesAsync(ct);
            return TypedResults.NoContent();
        });

        ws.MapDelete("/{slug}/teams/{tid:guid}/members/{mid:guid}", async (string slug, Guid tid, Guid mid, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var (w, _) = await WsAccess.RequireAsync(db, slug, me.RequiredUserId, WsRole.Admin, ct);
            var tm = await db.Set<TeamMember>().FirstOrDefaultAsync(x => x.Id == mid && x.TeamId == tid, ct) ?? throw ApiException.NotFound();
            db.Remove(tm);
            await db.SaveChangesAsync(ct);
            return TypedResults.NoContent();
        });

        // ---- invites ----
        ws.MapPost("/{slug}/invites", async (string slug, InviteCreateRequest r, ICurrentUser me, TwDbContext db, IEventBus bus, IEmailSender email, CancellationToken ct) =>
        {
            new Validation().Email(r.Email).ThrowIfInvalid();
            var (w, _) = await WsAccess.RequireAsync(db, slug, me.RequiredUserId, WsRole.Admin, ct);
            var emailNorm = r.Email.Trim().ToLowerInvariant();
            var existingUser = await db.Set<Modules.Identity.User>().FirstOrDefaultAsync(u => u.NormalizedEmail == emailNorm.ToUpperInvariant(), ct);
            if (existingUser is not null && await db.Set<WorkspaceMember>().AnyAsync(m => m.WorkspaceId == w.Id && m.UserId == existingUser.Id, ct))
                throw ApiException.Conflict("Người này đã là thành viên của workspace.", "email");
            if (await db.Set<Invite>().AnyAsync(i => i.WorkspaceId == w.Id && i.Email == emailNorm && i.AcceptedAt == null && i.DeclinedAt == null && i.ExpiresAt > DateTimeOffset.UtcNow, ct))
                throw ApiException.Conflict("Đã có lời mời đang chờ cho email này.", "email");

            var invite = new Invite
            {
                WorkspaceId = w.Id, Email = emailNorm, InvitedBy = me.RequiredUserId,
                Token = Hashes.RandomToken(32), ExpiresAt = DateTimeOffset.UtcNow.AddDays(7),
                ProjectId = r.ProjectId,
                Role = Enum.TryParse<WsRole>(r.Role, true, out var wr) && wr != WsRole.Owner ? wr : WsRole.Member,
                ProjectRole = Enum.TryParse<ProjectRole>(r.ProjectRole, true, out var pr) ? pr : ProjectRole.Member,
            };
            db.Add(invite);
            await db.SaveChangesAsync(ct);

            await bus.PublishAsync(new WorkspaceInviteEvent(w.Id, w.Name, w.Slug, emailNorm, existingUser?.Id, me.RequiredUserId, invite.Id, invite.Token), ct);
            return TypedResults.Created("", new InviteInfo(invite.Id, invite.Email, invite.Role.ToString(), invite.ProjectId, w.Name, w.Slug, "", invite.CreatedAt, invite.ExpiresAt, "pending", invite.Token));
        });

        ws.MapGet("/{slug}/invites", async (string slug, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var (w, _) = await WsAccess.RequireAsync(db, slug, me.RequiredUserId, WsRole.Admin, ct);
            var rows = await db.Set<Invite>().Where(i => i.WorkspaceId == w.Id && i.AcceptedAt == null && i.DeclinedAt == null).OrderByDescending(i => i.CreatedAt).ToListAsync(ct);
            return TypedResults.Ok(rows.Select(i => new InviteInfo(i.Id, i.Email, i.Role.ToString(), i.ProjectId, w.Name, w.Slug, "", i.CreatedAt, i.ExpiresAt, i.ExpiresAt < DateTimeOffset.UtcNow ? "expired" : "pending", i.Token)));
        });

        ws.MapDelete("/{slug}/invites/{inviteId:guid}", async (string slug, Guid inviteId, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var (w, _) = await WsAccess.RequireAsync(db, slug, me.RequiredUserId, WsRole.Admin, ct);
            var i = await db.Set<Invite>().FirstOrDefaultAsync(x => x.Id == inviteId && x.WorkspaceId == w.Id, ct) ?? throw ApiException.NotFound();
            db.Remove(i);
            await db.SaveChangesAsync(ct);
            return TypedResults.NoContent();
        });

        // lời mời của chính mình
        var inv = root.MapGroup("/api/v1/invites").WithTags("Invites").RequireAuthorization();

        inv.MapGet("/", async (ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var user = await db.Set<Modules.Identity.User>().FirstAsync(u => u.Id == me.RequiredUserId, ct);
            var rows = await (from i in db.Set<Invite>().Where(x => x.Email == user.Email && x.AcceptedAt == null && x.DeclinedAt == null && x.ExpiresAt > DateTimeOffset.UtcNow)
                              join w in db.Set<Workspace>() on i.WorkspaceId equals w.Id
                              join sender in db.Set<Modules.Identity.User>() on i.InvitedBy equals sender.Id
                              orderby i.CreatedAt descending
                              select new InviteInfo(i.Id, i.Email, i.Role.ToString(), i.ProjectId, w.Name, w.Slug, sender.DisplayName, i.CreatedAt, i.ExpiresAt, "pending", i.Token)).ToListAsync(ct);
            return TypedResults.Ok(rows);
        });

        inv.MapPost("/respond", async (InviteRespondRequest r, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var uid = me.RequiredUserId;
            var user = await db.Set<Modules.Identity.User>().FirstAsync(u => u.Id == uid, ct);
            var i = await db.Set<Invite>().FirstOrDefaultAsync(x => x.Token == r.Token.Trim(), ct) ?? throw ApiException.NotFound("Lời mời không tồn tại.");
            if (!i.Email.Equals(user.Email, StringComparison.OrdinalIgnoreCase)) throw ApiException.Forbidden("Lời mời này không dành cho tài khoản của bạn.");
            if (i.ExpiresAt < DateTimeOffset.UtcNow || i.AcceptedAt is not null || i.DeclinedAt is not null)
                throw ApiException.BadRequest("Lời mời đã hết hạn hoặc đã được xử lý.");

            if (!r.Accept)
            {
                i.DeclinedAt = DateTimeOffset.UtcNow;
                await db.SaveChangesAsync(ct);
                return TypedResults.Ok(new InviteRespondResponse(false));
            }

            i.AcceptedAt = DateTimeOffset.UtcNow;
            var member = await db.Set<WorkspaceMember>().FirstOrDefaultAsync(m => m.WorkspaceId == i.WorkspaceId && m.UserId == uid, ct);
            if (member is null)
                db.Add(new WorkspaceMember { WorkspaceId = i.WorkspaceId, UserId = uid, Role = i.Role, InvitedBy = i.InvitedBy });
            else member.DeletedAt = null;

            if (i.ProjectId is { } pid && !await db.Set<ProjectMember>().AnyAsync(m => m.ProjectId == pid && m.UserId == uid, ct))
                db.Add(new ProjectMember { ProjectId = pid, WorkspaceId = i.WorkspaceId, UserId = uid, Role = i.ProjectRole, AddedBy = i.InvitedBy });

            await db.SaveChangesAsync(ct);
            return TypedResults.Ok(new InviteRespondResponse(true));
        });

        // endpoints liên dự án (initiatives/teamspaces/dashboards) nằm ở Work module — tránh phụ thuộc vòng
    }

    private static async Task<WorkspaceSummary> SummaryAsync(Workspace w, Guid uid, TwDbContext db, CancellationToken ct)
    {
        var member = await db.Set<WorkspaceMember>().FirstOrDefaultAsync(m => m.WorkspaceId == w.Id && m.UserId == uid, ct);
        var members = await db.Set<WorkspaceMember>().CountAsync(m => m.WorkspaceId == w.Id, ct);
        var projects = await db.Set<ProjectMember>().Where(p => p.WorkspaceId == w.Id).Select(p => p.ProjectId).Distinct().CountAsync(ct);
        return new WorkspaceSummary(w.Id, w.Name, w.Slug, w.Description, w.LogoUrl, member?.Role.ToString() ?? "Guest", members, projects, w.CreatedAt);
    }
}
