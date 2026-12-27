using System.Text.Json;
using Google.Apis.Auth;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using TeamWorkspace.SharedKernel;

namespace TeamWorkspace.Modules.Identity;

public sealed class IdentityModule : IModule
{
    public string Name => "Identity";

    public void ConfigureServices(IServiceCollection services, IConfiguration config)
    {
        services.AddSingleton<TokenService>();
        services.AddScoped<AuthService>();
        services.AddScoped<IPasswordHasher<User>, PasswordHasher<User>>();
    }

    public void ConfigureModel(Microsoft.EntityFrameworkCore.ModelBuilder model)
    {
        model.Entity<User>(e =>
        {
            e.HasIndex(u => u.NormalizedEmail).IsUnique();
            e.HasIndex(u => u.StudentCode).IsUnique().HasFilter("[StudentCode] IS NOT NULL");
            e.HasIndex(u => u.LecturerCode).IsUnique().HasFilter("[LecturerCode] IS NOT NULL");
        });
        model.Entity<UserProfile>(e => e.HasIndex(p => p.UserId).IsUnique());
        model.Entity<AuthSession>(e => { e.HasIndex(s => s.RefreshTokenHash); e.HasIndex(s => s.UserId); });
        model.Entity<AccountToken>(e => e.HasIndex(t => new { t.CodeHash, t.Purpose }));
        model.Entity<UserExternalLogin>(e => e.HasIndex(x => new { x.Provider, x.Subject }).IsUnique());
    }

    public void MapEndpoints(IEndpointRouteBuilder root)
    {
        var integration = root.ServiceProvider.GetService<IntegrationOptions>() ?? new IntegrationOptions();
        var isSb = integration.IsSkillBridge;

        var auth = root.MapGroup("/api/v1/auth").WithTags("Auth");

        // Cấu hình public cho login UI — cho frontend biết OAuth và chế độ tích hợp đang bật mà không lộ secrets.
        auth.MapGet("/providers", (IConfiguration config) =>
        {
            var googleClientId = config["Google:ClientId"] ?? "";
            return TypedResults.Ok(new AuthProvidersResponse(
                googleClientId.Length > 0,
                googleClientId.Length > 0 ? googleClientId : null,
                isSb ? nameof(IntegrationMode.SkillBridge) : nameof(IntegrationMode.Standalone)));
        }).AllowAnonymous();

        if (!isSb)
        {
            auth.MapPost("/register", async (RegisterRequest r, AuthService svc, CancellationToken ct) =>
            {
                await svc.RegisterAsync(r, ct);
                return TypedResults.Created("", new ApiEnvelope<object>(new { message = "Đăng ký thành công. Kiểm tra email để lấy mã xác nhận." }));
            }).AllowAnonymous();

            auth.MapPost("/login", async (LoginRequest r, AuthService svc, CancellationToken ct) =>
            {
                new Validation().Required(r.Email, "email", "Email hoặc mã số").Required(r.Password, "password", "Mật khẩu").ThrowIfInvalid();
                return TypedResults.Ok(new ApiEnvelope<AuthTokens>(await svc.LoginAsync(r.Email, r.Password, ct)));
            }).AllowAnonymous();

            auth.MapPost("/google", async (GoogleLoginRequest r, IConfiguration config, AuthService svc, IHostEnvironment env, CancellationToken ct) =>
            {
                string email, subject, name;
                if (env.IsDevelopment() && r.Credential.StartsWith("dev-google-token:", StringComparison.OrdinalIgnoreCase))
                {
                    var parts = r.Credential.Split(':');
                    email = parts.ElementAtOrDefault(1)?.Trim() ?? "student@dntu.edu.vn";
                    name = parts.ElementAtOrDefault(2)?.Trim() ?? email[..email.IndexOf('@')];
                    subject = parts.ElementAtOrDefault(3)?.Trim() ?? "dev-" + Hashes.Sha256(email)[..16];
                }
                else
                {
                    var clientId = config["Google:ClientId"] ?? "";
                    if (clientId.Length == 0) throw new ApiException(503, "not_configured", "Đăng nhập Google chưa được cấu hình.");
                    GoogleJsonWebSignature.Payload payload;
                    try
                    {
                        payload = await GoogleJsonWebSignature.ValidateAsync(r.Credential, new GoogleJsonWebSignature.ValidationSettings { Audience = [clientId] });
                    }
                    catch (InvalidJwtException) { throw ApiException.Unauthorized("Thông tin đăng nhập Google không hợp lệ."); }
                    if (!payload.EmailVerified || string.IsNullOrWhiteSpace(payload.Email)) throw ApiException.Unauthorized();
                    email = payload.Email; subject = payload.Subject; name = payload.Name ?? email[..email.IndexOf('@')];
                }
                return TypedResults.Ok(new ApiEnvelope<AuthTokens>(await svc.LoginWithGoogleAsync(subject, email, name, r.TargetRole, ct)));
            }).AllowAnonymous();

            auth.MapPost("/refresh", async (RefreshRequest r, AuthService svc, CancellationToken ct) =>
                TypedResults.Ok(new ApiEnvelope<AuthTokens>(await svc.RefreshAsync(r.RefreshToken, ct)))).AllowAnonymous();

            auth.MapPost("/logout", async (ICurrentUser me, AuthService svc, CancellationToken ct) =>
            {
                if (me.SessionId is { } sid) await svc.RevokeAsync(sid, ct);
                return TypedResults.NoContent();
            }).RequireAuthorization();

            auth.MapPost("/logout-all", async (ICurrentUser me, AuthService svc, CancellationToken ct) =>
            {
                await svc.RevokeAllAsync(me.RequiredUserId, exceptSessionId: null, ct);
                return TypedResults.NoContent();
            }).RequireAuthorization();

            auth.MapGet("/sessions", async (string? status, string? q, int? page, int? pageSize, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
            {
                var uid = me.RequiredUserId;
                var pg = Math.Max(page ?? 1, 1);
                var size = pageSize is null or < 1 ? 20 : Math.Min(pageSize.Value, 100);
                var st = (status ?? "").Trim().ToLowerInvariant(); // active | ended | all
                var term = (q ?? "").Trim();
                var now = DateTimeOffset.UtcNow;

                IQueryable<AuthSession> rows = db.Set<AuthSession>().Where(s => s.UserId == uid);
                rows = st switch
                {
                    "ended" => rows.Where(s => s.RevokedAt != null || s.ExpiresAt <= now),
                    "all" => rows,
                    _ => rows.Where(s => s.RevokedAt == null && s.ExpiresAt > now),
                };
                if (term.Length > 0)
                    rows = rows.Where(s => (s.Ip != null && s.Ip.Contains(term)) || (s.UserAgent != null && s.UserAgent.Contains(term)));

                var total = await rows.CountAsync(ct);
                var list = await rows.OrderByDescending(s => s.CreatedAt).Skip((pg - 1) * size).Take(size).ToListAsync(ct);
                return TypedResults.Ok(new ApiEnvelope<object>(new Paged<SessionInfo>(
                    list.Select(s => new SessionInfo(s.Id, s.CreatedAt, s.ExpiresAt, s.Id == me.SessionId, s.Ip, s.UserAgent, s.RevokedAt)).ToList(),
                    total, pg, size)));
            }).RequireAuthorization();

            auth.MapPost("/logout-others", async (ICurrentUser me, AuthService svc, CancellationToken ct) =>
            {
                await svc.RevokeAllAsync(me.RequiredUserId, exceptSessionId: me.SessionId, ct);
                return TypedResults.NoContent();
            }).RequireAuthorization();

            auth.MapDelete("/sessions/{id:guid}", async (Guid id, ICurrentUser me, AuthService svc, TwDbContext db, CancellationToken ct) =>
            {
                var s = await db.Set<AuthSession>().FirstOrDefaultAsync(x => x.Id == id && x.UserId == me.RequiredUserId, ct)
                    ?? throw ApiException.NotFound();
                await svc.RevokeAsync(s.Id, ct);
                return TypedResults.NoContent();
            }).RequireAuthorization();

            auth.MapPost("/verify-email", async (VerifyEmailRequest r, AuthService svc, CancellationToken ct) =>
                TypedResults.Ok(new ApiEnvelope<AuthTokens>(await svc.VerifyEmailAsync(r.Email, r.Otp, ct)))).AllowAnonymous();

            auth.MapPost("/resend-verification", async (EmailRequest r, TwDbContext db, AuthService svc, IEmailSender email, CancellationToken ct) =>
            {
                var user = await db.Set<User>().FirstOrDefaultAsync(u => u.NormalizedEmail == r.Email.Trim().ToUpperInvariant(), ct);
                if (user is not null && user.EmailVerifiedAt is null)
                {
                    var otp = await svc.CreateTokenAsync(user, TokenPurpose.EmailVerification, TimeSpan.FromMinutes(15), ct);
                    await email.SendAsync(user.Email, "Mã xác nhận tài khoản DNTU TeamWorkspace", EmailTemplates.Otp(otp, "Xác nhận email đăng ký"), ct);
                }
                return Results.Accepted();
            }).AllowAnonymous();

            auth.MapPost("/forgot-password", async (EmailRequest r, AuthService svc, CancellationToken ct) =>
            {
                await svc.ForgotPasswordAsync(r.Email, ct);
                return Results.Accepted();
            }).AllowAnonymous();

            auth.MapPost("/reset-password", async (ResetPasswordRequest r, AuthService svc, CancellationToken ct) =>
            {
                await svc.ResetPasswordAsync(r.Token, r.NewPassword, ct);
                return TypedResults.NoContent();
            }).AllowAnonymous();

            auth.MapPost("/change-password", async (ChangePasswordRequest r, ICurrentUser me, AuthService svc, CancellationToken ct) =>
            {
                await svc.ChangePasswordAsync(me.RequiredUserId, r.CurrentPassword, r.NewPassword, ct);
                return TypedResults.NoContent();
            }).RequireAuthorization();

            auth.MapPost("/magic-link", async (MagicLinkRequest r, AuthService svc, CancellationToken ct) =>
            {
                await svc.SendMagicLinkAsync(r.Email, r.DisplayName, ct);
                return Results.Accepted();
            }).AllowAnonymous();

            auth.MapPost("/magic-link/verify", async (RefreshRequest r, AuthService svc, CancellationToken ct) =>
                TypedResults.Ok(new ApiEnvelope<AuthTokens>(await svc.ConsumeMagicLinkAsync(r.RefreshToken, ct)))).AllowAnonymous();
        }

        auth.MapGet("/me", async (ICurrentUser me, TwDbContext db, IServiceProvider sp, CancellationToken ct) =>
        {
            var uid = me.RequiredUserId;
            if (isSb)
            {
                var idSync = sp.GetService<ISkillBridgeIdentitySync>();
                if (idSync is not null && !await idSync.EnsureUserAndCheckActiveAsync(uid, ct))
                    throw ApiException.Unauthorized("Tài khoản đã bị khóa hoặc không tồn tại.");
                var projSync = sp.GetService<ISkillBridgeProjectSync>();
                if (projSync is not null)
                    await projSync.EnsureForUserAsync(uid, ct);
            }
            return TypedResults.Ok(new ApiEnvelope<MeResponse>(await BuildMeAsync(uid, db, ct)));
        }).RequireAuthorization();

        // ----- profile / preferences / onboarding -----
        var me2 = root.MapGroup("/api/v1/me").WithTags("Me").RequireAuthorization();

        if (!isSb)
        {
            me2.MapPatch("/profile", async (UpdateProfileRequest r, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
            {
                var user = await db.Set<User>().FirstAsync(u => u.Id == me.RequiredUserId, ct);
                if (r.DisplayName is not null)
                {
                    new Validation().Required(r.DisplayName, "displayName", "Tên hiển thị", 200, 2).ThrowIfInvalid();
                    user.DisplayName = r.DisplayName.Trim();
                }
                if (r.AvatarUrl is not null) user.AvatarUrl = r.AvatarUrl;
                if (r.PhoneNumber is not null) user.PhoneNumber = r.PhoneNumber;
                await db.SaveChangesAsync(ct);
                return TypedResults.Ok(new ApiEnvelope<MeResponse>(await BuildMeAsync(user.Id, db, ct)));
            });
        }

        me2.MapPatch("/preferences", async (UpdatePreferencesRequest r, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var p = await db.Set<UserProfile>().FirstAsync(x => x.UserId == me.RequiredUserId, ct);
            if (r.Theme is not null)
            {
                if (r.Theme is not ("system" or "light" or "dark")) throw ApiException.BadRequest("Theme không hợp lệ.", "theme");
                p.Theme = r.Theme;
            }
            if (r.Language is not null) p.Language = r.Language.Length > 8 ? r.Language[..8] : r.Language;
            if (r.Timezone is not null) p.Timezone = r.Timezone;
            if (r.StartOfWeek is { } dow)
            {
                if (dow is < 0 or > 6) throw ApiException.BadRequest("Ngày đầu tuần không hợp lệ.", "startOfWeek");
                p.StartOfWeek = dow;
            }
            if (r.DenseMode is { } dense) p.DenseMode = dense;
            await db.SaveChangesAsync(ct);
            return TypedResults.Ok(new ApiEnvelope<MeResponse>(await BuildMeAsync(me.RequiredUserId, db, ct)));
        });

        me2.MapPost("/onboarding", async (OnboardingRequest r, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var p = await db.Set<UserProfile>().FirstAsync(x => x.UserId == me.RequiredUserId, ct);
            p.UseCase = r.UseCase ?? p.UseCase;
            p.JobRole = r.JobRole ?? p.JobRole;
            if (r.Goals is not null) p.GoalsJson = JsonSerializer.Serialize(r.Goals);
            if (r.Completed) p.IsOnboarded = true;
            await db.SaveChangesAsync(ct);
            return TypedResults.Ok(new ApiEnvelope<MeResponse>(await BuildMeAsync(me.RequiredUserId, db, ct)));
        });

        me2.MapPost("/tour-completed", async (ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var p = await db.Set<UserProfile>().FirstAsync(x => x.UserId == me.RequiredUserId, ct);
            p.TourCompleted = true;
            await db.SaveChangesAsync(ct);
            return TypedResults.NoContent();
        });
    }

    public static async Task<MeResponse> BuildMeAsync(Guid userId, TwDbContext db, CancellationToken ct)
    {
        var user = await db.Set<User>().AsNoTracking().FirstAsync(u => u.Id == userId, ct);
        var p = await db.Set<UserProfile>().AsNoTracking().FirstAsync(x => x.UserId == userId, ct);

        // membership do các module khác cung cấp qua bảng chia sẻ — truy vấn động theo tên bảng nếu đã migrate
        var workspaces = new List<MembershipInfo>();
        var projects = new List<MembershipInfo>();
        try
        {
            var wsRows = await db.Database.SqlQuery<MembershipRow>($"""
                SELECT w.Id, w.Name, w.Slug AS SlugOrKey, m.Role FROM [tw].[WorkspaceMembers] m
                JOIN [tw].[Workspaces] w ON w.Id = m.WorkspaceId
                WHERE m.UserId = {userId} AND m.DeletedAt IS NULL AND w.DeletedAt IS NULL
                """).ToListAsync(ct);
            workspaces.AddRange(wsRows.Select(r => new MembershipInfo(r.Id, r.Name, r.SlugOrKey, r.Role)));
            var pRows = await db.Database.SqlQuery<MembershipRow>($"""
                SELECT p.Id, p.Name, p.[Key] AS SlugOrKey, m.Role FROM [tw].[ProjectMembers] m
                JOIN [tw].[Projects] p ON p.Id = m.ProjectId
                WHERE m.UserId = {userId} AND m.DeletedAt IS NULL AND p.DeletedAt IS NULL AND p.ArchivedAt IS NULL
                """).ToListAsync(ct);
            projects.AddRange(pRows.Select(r => new MembershipInfo(r.Id, r.Name, r.SlugOrKey, r.Role)));
        }
        catch { /* bảng chưa tồn tại ở lần migrate đầu — trả rỗng */ }

        return new MeResponse(
            user.Id, user.Email, user.DisplayName, user.Kind.ToString(),
            user.StudentCode, user.LecturerCode, user.CompanyName, user.AvatarUrl,
            user.EmailVerifiedAt is not null, user.IsSystemAdmin,
            new MeProfileResponse(p.Theme, p.Language, p.Timezone, p.StartOfWeek, p.DenseMode, p.IsOnboarded, p.UseCase, p.JobRole,
                JsonSerializer.Deserialize<string[]>(p.GoalsJson) ?? [], p.TourCompleted, p.LastWorkspaceId),
            workspaces, projects);
    }

    private sealed class MembershipRow
    {
        public Guid Id { get; set; }
        public string Name { get; set; } = "";
        public string SlugOrKey { get; set; } = "";
        public string Role { get; set; } = "";
    }
}
