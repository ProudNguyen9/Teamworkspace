using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Memory;
using TeamWorkspace.Modules.Identity;
using TeamWorkspace.SharedKernel;

namespace TeamWorkspace.Modules.SkillBridgeLink;

/// <summary>Synchronizes dbo.users into tw.Users and caches IsActive checks for ~60s.</summary>
public sealed class SkillBridgeIdentitySync(TwDbContext db, IMemoryCache cache) : ISkillBridgeIdentitySync
{
    private static string ActiveKey(Guid userId) => $"sb:active:{userId}";
    private static string SyncedKey(Guid userId) => $"sb:usersync:{userId}";

    public void InvalidateUser(Guid userId)
    {
        cache.Remove(ActiveKey(userId));
        cache.Remove(SyncedKey(userId));
    }

    public async Task<bool> EnsureUserAndCheckActiveAsync(Guid userId, CancellationToken ct)
    {
        if (cache.TryGetValue<bool>(ActiveKey(userId), out var cachedActive)
            && cache.TryGetValue<bool>(SyncedKey(userId), out var cachedSynced)
            && cachedSynced)
        {
            return cachedActive;
        }

        var sbUser = await db.Set<SbUser>().AsNoTracking().FirstOrDefaultAsync(u => u.Id == userId, ct);
        if (sbUser is null || !sbUser.IsActive)
        {
            cache.Set(ActiveKey(userId), false, TimeSpan.FromSeconds(60));
            cache.Set(SyncedKey(userId), true, TimeSpan.FromSeconds(60));
            return false;
        }

        await UpsertUserProjectionAsync(db, sbUser, ct);
        cache.Set(ActiveKey(userId), true, TimeSpan.FromSeconds(60));
        cache.Set(SyncedKey(userId), true, TimeSpan.FromSeconds(60));
        return true;
    }

    public static async Task UpsertUserProjectionAsync(TwDbContext db, SbUser sbUser, CancellationToken ct)
    {
        var roleNames = await (
            from ur in db.Set<SbUserRole>().AsNoTracking()
            join r in db.Set<SbRole>().AsNoTracking() on ur.RoleId equals r.Id
            where ur.UserId == sbUser.Id
            select r.NormalizedName
        ).ToListAsync(ct);

        var student = await db.Set<SbStudentProfile>().AsNoTracking().FirstOrDefaultAsync(s => s.UserId == sbUser.Id, ct);
        var lecturer = await db.Set<SbLecturerProfile>().AsNoTracking().FirstOrDefaultAsync(l => l.UserId == sbUser.Id, ct);
        var companyMember = await (
            from cm in db.Set<SbCompanyMember>().AsNoTracking()
            join c in db.Set<SbCompany>().AsNoTracking() on cm.CompanyId equals c.Id
            where cm.UserId == sbUser.Id
            select new { c.Name, c.TaxCode, c.LogoUrl }
        ).FirstOrDefaultAsync(ct);

        var kind = ResolveKind(roleNames, student is not null, lecturer is not null, companyMember is not null);
        var isSuperAdmin = roleNames.Contains("SUPER_ADMIN", StringComparer.OrdinalIgnoreCase);
        var avatar = student?.AvatarUrl ?? lecturer?.AvatarUrl ?? companyMember?.LogoUrl;
        var phone = student?.PhoneNumber ?? lecturer?.PhoneNumber;

        var twUser = await db.Set<User>().IgnoreQueryFilters().FirstOrDefaultAsync(u => u.Id == sbUser.Id, ct);
        var changed = false;

        if (twUser is null)
        {
            twUser = new User
            {
                Id = sbUser.Id,
                Email = sbUser.Email,
                NormalizedEmail = sbUser.NormalizedEmail,
                PasswordHash = "EXTERNAL_SKILLBRIDGE",
                DisplayName = sbUser.DisplayName,
                Kind = kind,
                StudentCode = student?.StudentCode,
                LecturerCode = lecturer?.LecturerCode,
                CompanyName = companyMember?.Name,
                TaxCode = companyMember?.TaxCode,
                PhoneNumber = phone,
                AvatarUrl = avatar,
                IsSystemAdmin = isSuperAdmin,
                IsActive = sbUser.IsActive,
                EmailVerifiedAt = sbUser.EmailVerified ? DateTimeOffset.UtcNow : null,
                LastLoginAt = DateTimeOffset.UtcNow,
            };
            db.Add(twUser);
            changed = true;
        }
        else
        {
            if (twUser.Email != sbUser.Email) { twUser.Email = sbUser.Email; changed = true; }
            if (twUser.NormalizedEmail != sbUser.NormalizedEmail) { twUser.NormalizedEmail = sbUser.NormalizedEmail; changed = true; }
            if (twUser.DisplayName != sbUser.DisplayName) { twUser.DisplayName = sbUser.DisplayName; changed = true; }
            if (twUser.Kind != kind) { twUser.Kind = kind; changed = true; }
            if (twUser.StudentCode != student?.StudentCode) { twUser.StudentCode = student?.StudentCode; changed = true; }
            if (twUser.LecturerCode != lecturer?.LecturerCode) { twUser.LecturerCode = lecturer?.LecturerCode; changed = true; }
            if (twUser.CompanyName != companyMember?.Name) { twUser.CompanyName = companyMember?.Name; changed = true; }
            if (twUser.TaxCode != companyMember?.TaxCode) { twUser.TaxCode = companyMember?.TaxCode; changed = true; }
            if (twUser.PhoneNumber != phone) { twUser.PhoneNumber = phone; changed = true; }
            if (twUser.AvatarUrl != avatar) { twUser.AvatarUrl = avatar; changed = true; }
            if (twUser.IsSystemAdmin != isSuperAdmin) { twUser.IsSystemAdmin = isSuperAdmin; changed = true; }
            if (twUser.IsActive != sbUser.IsActive) { twUser.IsActive = sbUser.IsActive; changed = true; }
            if (twUser.DeletedAt is not null && sbUser.IsActive) { twUser.DeletedAt = null; changed = true; }
            if (sbUser.EmailVerified && twUser.EmailVerifiedAt is null) { twUser.EmailVerifiedAt = DateTimeOffset.UtcNow; changed = true; }
        }

        var profile = await db.Set<UserProfile>().FirstOrDefaultAsync(p => p.UserId == sbUser.Id, ct);
        if (profile is null)
        {
            db.Add(new UserProfile { UserId = sbUser.Id, IsOnboarded = true });
            changed = true;
        }

        if (changed)
            await db.SaveChangesAsync(ct);
    }

    private static AccountKind ResolveKind(List<string> roles, bool hasStudent, bool hasLecturer, bool hasCompany)
    {
        if (roles.Contains("STUDENT", StringComparer.OrdinalIgnoreCase) || hasStudent) return AccountKind.Student;
        if (roles.Contains("LECTURER", StringComparer.OrdinalIgnoreCase) || hasLecturer) return AccountKind.Lecturer;
        if (roles.Contains("COMPANY", StringComparer.OrdinalIgnoreCase) || hasCompany) return AccountKind.Company;
        return AccountKind.Lecturer;
    }
}
