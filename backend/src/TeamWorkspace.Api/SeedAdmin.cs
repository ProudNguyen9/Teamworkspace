using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using TeamWorkspace.Modules.Identity;
using TeamWorkspace.SharedKernel;

namespace TeamWorkspace.Api;

/// <summary>
/// Seed tài khoản quản trị đầu tiên cho production self-hosted.
/// Chỉ chạy khi: cấu hình SeedAdmin:Email + SeedAdmin:Password tồn tại VÀ database chưa có user nào.
/// Không bao giờ ghi đè user có sẵn — an toàn khi restart container.
/// </summary>
public static class SeedAdmin
{
    public static async Task EnsureAsync(IServiceProvider sp, TwDbContext db, IConfiguration config)
    {
        var email = config["SeedAdmin:Email"]?.Trim();
        var password = config["SeedAdmin:Password"];
        if (string.IsNullOrWhiteSpace(email) || string.IsNullOrWhiteSpace(password)) return;
        if (password.Length < 12) return; // ép mật khẩu mạnh — bỏ qua thay vì tạo tài khoản yếu
        if (await db.Set<User>().AnyAsync()) return;

        var hasher = sp.GetRequiredService<IPasswordHasher<User>>();
        email = email.ToLowerInvariant();
        var user = new User
        {
            Email = email,
            NormalizedEmail = email.ToUpperInvariant(),
            DisplayName = config["SeedAdmin:DisplayName"]?.Trim() is { Length: >= 2 } n ? n : "Quản trị hệ thống",
            Kind = AccountKind.Lecturer,
            IsSystemAdmin = true,
            EmailVerifiedAt = DateTimeOffset.UtcNow,
            LastLoginAt = DateTimeOffset.UtcNow,
        };
        user.PasswordHash = hasher.HashPassword(user, password);
        db.Add(user);
        db.Add(new UserProfile { UserId = user.Id, IsOnboarded = true });
        await db.SaveChangesAsync();
    }
}
