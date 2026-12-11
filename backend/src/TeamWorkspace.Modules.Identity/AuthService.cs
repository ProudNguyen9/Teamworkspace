using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.IdentityModel.Tokens;
using StackExchange.Redis;
using TeamWorkspace.SharedKernel;

namespace TeamWorkspace.Modules.Identity;

public sealed class JwtOptions
{
    public string SigningKey { get; set; } = "dev-signing-key-change-me-at-least-sixty-four-characters-long-0123456789";
    public string Issuer { get; set; } = "teamworkspace";
    public string Audience { get; set; } = "teamworkspace";
    public int AccessTokenMinutes { get; set; } = 60;
    public int RefreshDays { get; set; } = 30;
}


public sealed class TokenService(IConfiguration config, IConnectionMultiplexer redis)
{
    private readonly JwtOptions _opt = config.GetSection("Jwt").Get<JwtOptions>() ?? new JwtOptions();

    public JwtOptions Options => _opt;

    public (string Token, DateTimeOffset ExpiresAt) CreateAccessToken(User user, Guid sessionId)
    {
        var expires = DateTimeOffset.UtcNow.AddMinutes(_opt.AccessTokenMinutes);
        var creds = new SigningCredentials(new SymmetricSecurityKey(Encoding.UTF8.GetBytes(_opt.SigningKey)), SecurityAlgorithms.HmacSha256);
        var claims = new List<Claim>
        {
            new("sub", user.Id.ToString()),
            new("sid", sessionId.ToString()),
            new(JwtRegisteredClaimNames.Email, user.Email),
            new("name", user.DisplayName),
        };
        if (user.IsSystemAdmin) claims.Add(new Claim(ClaimTypes.Role, "admin"));
        var jwt = new JwtSecurityToken(_opt.Issuer, _opt.Audience, claims, expires: expires.UtcDateTime, signingCredentials: creds);
        return (new JwtSecurityTokenHandler().WriteToken(jwt), expires);
    }

    public (string Token, string Hash, DateTimeOffset ExpiresAt) CreateRefreshToken()
    {
        var token = Hashes.RandomToken();
        return (token, Hashes.Sha256(token), DateTimeOffset.UtcNow.AddDays(_opt.RefreshDays));
    }

    public async Task CacheRefreshAsync(string hash, Guid sessionId, TimeSpan ttl)
    {
        if (!redis.IsConnected) return; // Redis chưa kết nối — bỏ qua thay vì chờ syncTimeout
        try { await redis.GetDatabase().StringSetAsync($"tw:rt:{hash}", sessionId.ToString(), ttl); }
        catch { /* Redis lỗi thì vẫn còn kiểm tra qua DB */ }
    }

    public async Task DropRefreshAsync(string hash)
    {
        if (!redis.IsConnected) return;
        try { await redis.GetDatabase().KeyDeleteAsync($"tw:rt:{hash}"); } catch { }
    }

    public TokenValidationParameters ValidationParameters() => new()
    {
        ValidateIssuer = true, ValidIssuer = _opt.Issuer,
        ValidateAudience = true, ValidAudience = _opt.Audience,
        ValidateIssuerSigningKey = true,
        IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(_opt.SigningKey)),
        ValidateLifetime = true,
        ClockSkew = TimeSpan.FromSeconds(30),
        NameClaimType = "sub",
    };
}

public sealed class AuthService(TwDbContext db, TokenService tokens, IPasswordHasher<User> hasher, IEmailSender mailer, IConfiguration config, IHttpContextAccessor http)
{
    private string TestDomain => config["Auth:TestEmailDomain"] ?? "@teamworkspace.local";
    private bool IsCampusEmail(string email) =>
        email.EndsWith("@dntu.edu.vn", StringComparison.OrdinalIgnoreCase) || email.EndsWith(TestDomain, StringComparison.OrdinalIgnoreCase);

    public async Task<Guid> RegisterAsync(RegisterRequest r, CancellationToken ct)
    {
        var v = new Validation().Email(r.Email).Required(r.DisplayName, "displayName", "Tên hiển thị", 200, 2)
            .Required(r.Password, "password", "Mật khẩu", 128, 12);
        var email = r.Email.Trim().ToLowerInvariant();
        var kindRaw = (r.AccountType ?? "Student").Trim();
        if (!Enum.TryParse<AccountKind>(kindRaw, true, out var kind)) v.Add("accountType", "Loại tài khoản không hợp lệ.");

        if (kind is AccountKind.Student or AccountKind.Lecturer && !IsCampusEmail(email))
            v.Add("email", "Sinh viên và giảng viên cần đăng ký bằng email @dntu.edu.vn.");
        if (kind == AccountKind.Student) v.Required(r.StudentCode, "studentCode", "Mã số sinh viên", 32);
        if (kind == AccountKind.Lecturer) v.Required(r.LecturerCode, "lecturerCode", "Mã giảng viên", 32);
        if (kind == AccountKind.Company) v.Required(r.CompanyName ?? r.DisplayName, "companyName", "Tên doanh nghiệp", 200);
        if (!string.IsNullOrWhiteSpace(r.TaxCode) && !System.Text.RegularExpressions.Regex.IsMatch(r.TaxCode.Trim(), @"^\d{10}(\d{3})?$"))
            v.Add("taxCode", "Mã số thuế phải gồm 10 hoặc 13 chữ số.");
        v.ThrowIfInvalid();

        var normalized = email.ToUpperInvariant();
        if (await db.Set<User>().AnyAsync(u => u.NormalizedEmail == normalized, ct))
            throw ApiException.Conflict("Email này đã được đăng ký. Hãy đăng nhập hoặc dùng email khác.", "email");
        var studentCode = r.StudentCode?.Trim().ToUpperInvariant();
        if (studentCode is not null && await db.Set<User>().AnyAsync(u => u.StudentCode == studentCode, ct))
            throw ApiException.Conflict("Mã số sinh viên này đã tồn tại trong hệ thống.", "studentCode");
        var lecturerCode = r.LecturerCode?.Trim().ToUpperInvariant();
        if (lecturerCode is not null && await db.Set<User>().AnyAsync(u => u.LecturerCode == lecturerCode, ct))
            throw ApiException.Conflict("Mã giảng viên này đã tồn tại trong hệ thống.", "lecturerCode");

        var user = new User
        {
            Email = email, NormalizedEmail = normalized, DisplayName = r.DisplayName.Trim(), Kind = kind,
            StudentCode = studentCode, LecturerCode = lecturerCode,
            CompanyName = r.CompanyName?.Trim(), TaxCode = r.TaxCode?.Trim(), PhoneNumber = r.PhoneNumber?.Trim(),
        };
        user.PasswordHash = hasher.HashPassword(user, r.Password);
        db.Add(user);
        db.Add(new UserProfile { UserId = user.Id });
        await db.SaveChangesAsync(ct);

        var otp = await CreateTokenAsync(user, TokenPurpose.EmailVerification, TimeSpan.FromMinutes(15), ct);
        await mailer.SendAsync(email, "Mã xác nhận tài khoản DNTU TeamWorkspace", EmailTemplates.Otp(otp, "Xác nhận email đăng ký"), ct);
        return user.Id;
    }

    public async Task<AuthTokens> LoginAsync(string identifier, string password, CancellationToken ct)
    {
        var idf = identifier.Trim();
        var normalized = idf.ToUpperInvariant();
        var user = await db.Set<User>().FirstOrDefaultAsync(u =>
            u.NormalizedEmail == normalized || u.StudentCode == normalized || u.LecturerCode == normalized, ct);
        if (user is null || !user.IsActive) throw ApiException.Unauthorized("Email/mã số hoặc mật khẩu không đúng.");
        var check = hasher.VerifyHashedPassword(user, user.PasswordHash, password);
        if (check == PasswordVerificationResult.Failed) throw ApiException.Unauthorized("Email/mã số hoặc mật khẩu không đúng.");
        if (check == PasswordVerificationResult.SuccessRehashNeeded)
        {
            user.PasswordHash = hasher.HashPassword(user, password);
        }
        user.LastLoginAt = DateTimeOffset.UtcNow;
        var result = await IssueTokensAsync(user, isNewUser: false, ct);
        await db.SaveChangesAsync(ct);
        return result;
    }

    public async Task<AuthTokens> IssueTokensAsync(User user, bool isNewUser, CancellationToken ct)
    {
        var ctx = http.HttpContext;
        var (rt, rtHash, rtExp) = tokens.CreateRefreshToken();
        var session = new AuthSession
        {
            UserId = user.Id, RefreshTokenHash = rtHash, ExpiresAt = rtExp,
            Ip = ctx?.Connection.RemoteIpAddress?.ToString(), UserAgent = ctx?.Request.Headers.UserAgent.ToString(),
        };
        db.Add(session);
        await db.SaveChangesAsync(ct);
        await tokens.CacheRefreshAsync(rtHash, session.Id, rtExp - DateTimeOffset.UtcNow);
        var (at, atExp) = tokens.CreateAccessToken(user, session.Id);
        return new AuthTokens(at, atExp, rt, rtExp, session.Id, isNewUser, user.EmailVerifiedAt is null);
    }

    public async Task<AuthTokens> RefreshAsync(string refreshToken, CancellationToken ct)
    {
        var hash = Hashes.Sha256(refreshToken.Trim());
        var session = await db.Set<AuthSession>().FirstOrDefaultAsync(s => s.RefreshTokenHash == hash, ct)
            ?? throw ApiException.Unauthorized("Phiên đăng nhập không hợp lệ.");
        if (session.RevokedAt is not null || session.ExpiresAt < DateTimeOffset.UtcNow)
            throw ApiException.Unauthorized("Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.");
        var user = await db.Set<User>().FirstOrDefaultAsync(u => u.Id == session.UserId, ct)
            ?? throw ApiException.Unauthorized();
        if (!user.IsActive) throw ApiException.Unauthorized("Tài khoản đã bị khóa.");

        // rotate
        var (rt, rtHash, rtExp) = tokens.CreateRefreshToken();
        await tokens.DropRefreshAsync(session.RefreshTokenHash);
        session.RefreshTokenHash = rtHash;
        session.ExpiresAt = rtExp;
        await db.SaveChangesAsync(ct);
        await tokens.CacheRefreshAsync(rtHash, session.Id, rtExp - DateTimeOffset.UtcNow);
        var (at, atExp) = tokens.CreateAccessToken(user, session.Id);
        return new AuthTokens(at, atExp, rt, rtExp, session.Id, false, user.EmailVerifiedAt is null);
    }

    public async Task RevokeAsync(Guid sessionId, CancellationToken ct)
    {
        var s = await db.Set<AuthSession>().FirstOrDefaultAsync(x => x.Id == sessionId, ct);
        if (s is null || s.RevokedAt is not null) return;
        s.RevokedAt = DateTimeOffset.UtcNow;
        await tokens.DropRefreshAsync(s.RefreshTokenHash);
        await db.SaveChangesAsync(ct);
    }

    public async Task RevokeAllAsync(Guid userId, Guid? exceptSessionId, CancellationToken ct)
    {
        var sessions = await db.Set<AuthSession>().Where(x => x.UserId == userId && x.RevokedAt == null).ToListAsync(ct);
        foreach (var s in sessions)
        {
            if (exceptSessionId is not null && s.Id == exceptSessionId) continue;
            s.RevokedAt = DateTimeOffset.UtcNow;
            await tokens.DropRefreshAsync(s.RefreshTokenHash);
        }
        await db.SaveChangesAsync(ct);
    }

    public async Task<string> CreateTokenAsync(User user, TokenPurpose purpose, TimeSpan ttl, CancellationToken ct)
    {
        // vô hiệu token cũ cùng mục đích
        var olds = await db.Set<AccountToken>().Where(t => t.UserId == user.Id && t.Purpose == purpose && t.ConsumedAt == null).ToListAsync(ct);
        foreach (var o in olds) o.ConsumedAt = DateTimeOffset.UtcNow;

        var code = purpose == TokenPurpose.EmailVerification ? Hashes.Otp() : Hashes.RandomToken(32);
        db.Add(new AccountToken { UserId = user.Id, Purpose = purpose, CodeHash = Hashes.Sha256(code), ExpiresAt = DateTimeOffset.UtcNow.Add(ttl) });
        await db.SaveChangesAsync(ct);
        return code;
    }

    public async Task<User> ConsumeTokenAsync(string code, TokenPurpose purpose, CancellationToken ct, string? forEmail = null)
    {
        if (string.IsNullOrWhiteSpace(code)) throw ApiException.Unauthorized("Mã xác nhận không đúng hoặc đã hết hạn.");
        var hash = Hashes.Sha256(code.Trim());
        var token = await db.Set<AccountToken>().FirstOrDefaultAsync(t => t.CodeHash == hash && t.Purpose == purpose, ct)
            ?? throw ApiException.Unauthorized("Mã xác nhận không đúng hoặc đã hết hạn.");
        if (token.ConsumedAt is not null || token.ExpiresAt < DateTimeOffset.UtcNow)
            throw ApiException.Unauthorized("Mã xác nhận không đúng hoặc đã hết hạn.");
        var user = await db.Set<User>().FirstAsync(u => u.Id == token.UserId, ct);
        if (forEmail is not null && !user.Email.Equals(forEmail.Trim(), StringComparison.OrdinalIgnoreCase))
        {
            token.Attempts++;
            await db.SaveChangesAsync(ct);
            throw ApiException.Unauthorized("Mã xác nhận không đúng hoặc đã hết hạn.");
        }
        if (token.Attempts >= 5) throw ApiException.Unauthorized("Mã xác nhận đã bị khóa do nhập sai nhiều lần.");
        token.ConsumedAt = DateTimeOffset.UtcNow;
        return user;
    }

    public async Task<AuthTokens> VerifyEmailAsync(string email, string otp, CancellationToken ct)
    {
        var user = await db.Set<User>().FirstOrDefaultAsync(u => u.NormalizedEmail == email.Trim().ToUpperInvariant(), ct)
            ?? throw ApiException.Unauthorized("Mã xác nhận không đúng hoặc đã hết hạn.");
        var owner = await ConsumeTokenAsync(otp, TokenPurpose.EmailVerification, ct, email);
        if (owner.Id != user.Id) throw ApiException.Unauthorized("Mã xác nhận không đúng hoặc đã hết hạn.");
        user.EmailVerifiedAt ??= DateTimeOffset.UtcNow;
        var tokensOut = await IssueTokensAsync(user, isNewUser: false, ct);
        await db.SaveChangesAsync(ct);
        return tokensOut;
    }

    public async Task ForgotPasswordAsync(string email, CancellationToken ct)
    {
        var user = await db.Set<User>().FirstOrDefaultAsync(u => u.NormalizedEmail == email.Trim().ToUpperInvariant(), ct);
        if (user is null) return; // không tiết lộ email tồn tại hay không
        var token = await CreateTokenAsync(user, TokenPurpose.PasswordReset, TimeSpan.FromMinutes(30), ct);
        var fe = config["Frontend:BaseUrl"] ?? "http://localhost:5173";
        await mailer.SendAsync(user.Email, "Đặt lại mật khẩu DNTU TeamWorkspace",
            EmailTemplates.Layout("Đặt lại mật khẩu", "<p>Bạn vừa yêu cầu đặt lại mật khẩu. Liên kết có hiệu lực trong 30 phút.</p>", "Đặt lại mật khẩu", $"{fe}/reset-password?token={token}"), ct);
    }

    public async Task ResetPasswordAsync(string token, string newPassword, CancellationToken ct)
    {
        new Validation().Required(newPassword, "newPassword", "Mật khẩu mới", 128, 12).ThrowIfInvalid();
        var user = await ConsumeTokenAsync(token, TokenPurpose.PasswordReset, ct);
        user.PasswordHash = hasher.HashPassword(user, newPassword);
        await RevokeAllAsync(user.Id, exceptSessionId: null, ct);
        await db.SaveChangesAsync(ct);
    }

    public async Task ChangePasswordAsync(Guid userId, string current, string next, CancellationToken ct)
    {
        new Validation().Required(next, "newPassword", "Mật khẩu mới", 128, 12).ThrowIfInvalid();
        var user = await db.Set<User>().FirstAsync(u => u.Id == userId, ct);
        if (hasher.VerifyHashedPassword(user, user.PasswordHash, current) == PasswordVerificationResult.Failed)
            throw new ApiException(422, "validation_failed", "Mật khẩu hiện tại không đúng.", new Dictionary<string, string[]> { ["currentPassword"] = ["Mật khẩu hiện tại không đúng."] });
        user.PasswordHash = hasher.HashPassword(user, next);
        await db.SaveChangesAsync(ct);
    }

    public async Task<AuthTokens> LoginWithGoogleAsync(string subject, string email, string displayName, string? targetRole, CancellationToken ct)
    {
        email = email.Trim().ToLowerInvariant();
        if ((targetRole is "Student" or "Lecturer") && !IsCampusEmail(email))
            throw ApiException.BadRequest("Sinh viên và giảng viên cần đăng nhập bằng tài khoản Google DNTU (@dntu.edu.vn).", "credential");

        var linked = await db.Set<UserExternalLogin>().FirstOrDefaultAsync(x => x.Provider == "google" && x.Subject == subject, ct);
        User? user;
        var isNew = false;
        if (linked is not null)
        {
            user = await db.Set<User>().FirstAsync(u => u.Id == linked.UserId, ct);
        }
        else
        {
            user = await db.Set<User>().FirstOrDefaultAsync(u => u.NormalizedEmail == email.ToUpperInvariant(), ct);
            if (user is null)
            {
                var kind = targetRole switch { "Lecturer" => AccountKind.Lecturer, "Company" => AccountKind.Company, _ => AccountKind.Student };
                user = new User
                {
                    Email = email, NormalizedEmail = email.ToUpperInvariant(), DisplayName = displayName,
                    Kind = kind, EmailVerifiedAt = DateTimeOffset.UtcNow, LastLoginAt = DateTimeOffset.UtcNow,
                };
                // password ngẫu nhiên — tài khoản Google-only vẫn có thể đặt mật khẩu sau qua quên mật khẩu
                user.PasswordHash = hasher.HashPassword(user, Hashes.RandomToken(24));
                db.Add(user);
                db.Add(new UserProfile { UserId = user.Id });
                db.Add(new UserExternalLogin { UserId = user.Id, Provider = "google", Subject = subject });
                isNew = true;
                await db.SaveChangesAsync(ct);
                return await IssueTokensAsync(user, isNewUser: true, ct);
            }
            db.Add(new UserExternalLogin { UserId = user.Id, Provider = "google", Subject = subject });
        }
        if (!user.IsActive) throw ApiException.Unauthorized("Tài khoản đã bị khóa.");
        user.EmailVerifiedAt ??= DateTimeOffset.UtcNow;
        user.LastLoginAt = DateTimeOffset.UtcNow;
        var result = await IssueTokensAsync(user, isNew, ct);
        await db.SaveChangesAsync(ct);
        return result;
    }

    public async Task SendMagicLinkAsync(string email, string? displayName, CancellationToken ct)
    {
        email = email.Trim().ToLowerInvariant();
        if (!IsCampusEmail(email)) throw ApiException.BadRequest("Magic link chỉ hỗ trợ email trường @dntu.edu.vn.", "email");
        var user = await db.Set<User>().FirstOrDefaultAsync(u => u.NormalizedEmail == email.ToUpperInvariant(), ct);
        if (user is null)
        {
            user = new User
            {
                Email = email, NormalizedEmail = email.ToUpperInvariant(),
                DisplayName = string.IsNullOrWhiteSpace(displayName) ? email[..email.IndexOf('@')] : displayName.Trim(),
                Kind = AccountKind.Student, EmailVerifiedAt = DateTimeOffset.UtcNow,
            };
            user.PasswordHash = hasher.HashPassword(user, Hashes.RandomToken(24));
            db.Add(user);
            db.Add(new UserProfile { UserId = user.Id });
            await db.SaveChangesAsync(ct);
        }
        var token = await CreateTokenAsync(user, TokenPurpose.MagicLink, TimeSpan.FromMinutes(15), ct);
        var fe = config["Frontend:BaseUrl"] ?? "http://localhost:5173";
        await mailer.SendAsync(email, "Liên kết đăng nhập DNTU TeamWorkspace",
            EmailTemplates.Layout("Đăng nhập bằng liên kết", "<p>Nhấn nút bên dưới để đăng nhập — không cần mật khẩu. Liên kết dùng một lần, hết hạn sau 15 phút.</p>", "Đăng nhập", $"{fe}/magic?token={token}"), ct);
    }

    public async Task<AuthTokens> ConsumeMagicLinkAsync(string token, CancellationToken ct)
    {
        var user = await ConsumeTokenAsync(token, TokenPurpose.MagicLink, ct);
        user.EmailVerifiedAt ??= DateTimeOffset.UtcNow;
        user.LastLoginAt = DateTimeOffset.UtcNow;
        var result = await IssueTokensAsync(user, isNewUser: false, ct);
        await db.SaveChangesAsync(ct);
        return result;
    }
}
