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

public sealed record WorkspaceSummary(Guid Id, string Name, string Slug, string? Description, string? LogoUrl, string Role, int MemberCount, int ProjectCount, DateTimeOffset CreatedAt);
public sealed record WorkspaceDetail(Guid Id, string Name, string Slug, string Description, string? LogoUrl, string Timezone, string MyRole, int MemberCount, DateTimeOffset CreatedAt);
public sealed record MemberInfo(Guid Id, Guid UserId, string DisplayName, string Email, string? AvatarUrl, string Role, DateTimeOffset JoinedAt);
public sealed record InviteInfo(Guid Id, string Email, string Role, Guid? ProjectId, string WorkspaceName, string WorkspaceSlug, string InvitedByName, DateTimeOffset CreatedAt, DateTimeOffset ExpiresAt, string Status, string Token);

public sealed class WorkspacesModule : IModule
{
    public string Name => "Workspaces";

    public void ConfigureServices(IServiceCollection services, IConfiguration config) { }

    public void ConfigureModel(ModelBuilder model)
    {
        model.Entity<Workspace>(e => e.HasIndex(w => w.Slug).IsUnique());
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
    }

    public void MapEndpoints(IEndpointRouteBuilder root)
    {
        var ws = root.MapGroup("/api/v1/workspaces").WithTags("Workspaces").RequireAuthorization();

        ws.MapPost("/", async (WorkspaceCreateRequest r, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            new Validation().Required(r.Name, "name", "Tên workspace", 120, 2).ThrowIfInvalid();
            var baseSlug = Slugs.Slugify(r.Name);
            var slug = baseSlug;
            for (var i = 2; await db.Set<Workspace>().AnyAsync(w => w.Slug == slug, ct); i++)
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
            var ids = await db.Set<WorkspaceMember>().Where(m => m.UserId == uid).Select(m => m.WorkspaceId).ToListAsync(ct);
            var list = new List<WorkspaceSummary>();
            foreach (var w in await db.Set<Workspace>().Where(x => ids.Contains(x.Id)).OrderBy(x => x.Name).ToListAsync(ct))
                list.Add(await SummaryAsync(w, uid, db, ct));
            return TypedResults.Ok(list);
        });

        ws.MapGet("/slug-check", async (string slug, TwDbContext db, CancellationToken ct) =>
        {
            var s = Slugs.Slugify(slug);
            return TypedResults.Ok(new SlugCheckResponse(s, !await db.Set<Workspace>().AnyAsync(w => w.Slug == s, ct)));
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
    }

    private static async Task<WorkspaceSummary> SummaryAsync(Workspace w, Guid uid, TwDbContext db, CancellationToken ct)
    {
        var member = await db.Set<WorkspaceMember>().FirstOrDefaultAsync(m => m.WorkspaceId == w.Id && m.UserId == uid, ct);
        var members = await db.Set<WorkspaceMember>().CountAsync(m => m.WorkspaceId == w.Id, ct);
        var projects = await db.Set<ProjectMember>().Where(p => p.WorkspaceId == w.Id).Select(p => p.ProjectId).Distinct().CountAsync(ct);
        return new WorkspaceSummary(w.Id, w.Name, w.Slug, w.Description, w.LogoUrl, member?.Role.ToString() ?? "Guest", members, projects, w.CreatedAt);
    }
}
