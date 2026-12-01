using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using TeamWorkspace.Modules.Identity;
using TeamWorkspace.SharedKernel;

namespace TeamWorkspace.Api;

/// <summary>Seed môi trường dev: tài khoản kiểm thử theo docs auth — mật khẩu chung TeamWorkspace.Test#2026.</summary>
public static class DevSeed
{
    public const string TestPassword = "TeamWorkspace.Test#2026";

    public static readonly Guid AdminId = Guid.Parse("11111111-1111-4111-8111-111111111111");
    public static readonly Guid LecturerId = Guid.Parse("22222222-2222-4222-8222-222222222222");
    public static readonly Guid Student1Id = Guid.Parse("33333333-3333-4333-8333-333333333333");
    public static readonly Guid Student2Id = Guid.Parse("44444444-4444-4444-8444-444444444444");

    public static async Task EnsureAsync(IServiceProvider sp, TwDbContext db)
    {
        if (await db.Set<User>().AnyAsync()) return;
        var hasher = sp.GetRequiredService<IPasswordHasher<User>>();

        void AddUser(Guid id, string email, string name, AccountKind kind, string? student = null, string? lecturer = null, bool admin = false)
        {
            var u = new User
            {
                Id = id, Email = email, NormalizedEmail = email.ToUpperInvariant(), DisplayName = name, Kind = kind,
                StudentCode = student, LecturerCode = lecturer, IsSystemAdmin = admin,
                EmailVerifiedAt = DateTimeOffset.UtcNow, LastLoginAt = DateTimeOffset.UtcNow,
            };
            u.PasswordHash = hasher.HashPassword(u, TestPassword);
            db.Add(u);
            db.Add(new UserProfile { UserId = id, IsOnboarded = true });
        }

        AddUser(AdminId, "admin@teamworkspace.local", "Quản trị hệ thống", AccountKind.Lecturer, lecturer: "GV000", admin: true);
        AddUser(LecturerId, "lecturer@teamworkspace.local", "ThS. Nguyễn Thị Minh", AccountKind.Lecturer, lecturer: "GV001");
        AddUser(Student1Id, "student1@teamworkspace.local", "Nguyễn Văn An", AccountKind.Student, student: "2121110001");
        AddUser(Student2Id, "student2@teamworkspace.local", "Trần Thị Bích", AccountKind.Student, student: "2121110002");
        await db.SaveChangesAsync();
    }
}
