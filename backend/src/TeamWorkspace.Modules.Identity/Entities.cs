using TeamWorkspace.SharedKernel;

namespace TeamWorkspace.Modules.Identity;

public enum AccountKind { Student, Lecturer, Company }
public enum TokenPurpose { EmailVerification, PasswordReset, MagicLink }

public sealed class User : Entity, ISoftDelete
{
    public string Email { get; set; } = "";
    public string NormalizedEmail { get; set; } = "";
    public string PasswordHash { get; set; } = "";
    public string DisplayName { get; set; } = "";
    public AccountKind Kind { get; set; }
    public string? StudentCode { get; set; }
    public string? LecturerCode { get; set; }
    public string? CompanyName { get; set; }
    public string? TaxCode { get; set; }
    public string? PhoneNumber { get; set; }
    public string? AvatarUrl { get; set; }
    public bool IsSystemAdmin { get; set; }
    public bool IsActive { get; set; } = true;
    public DateTimeOffset? EmailVerifiedAt { get; set; }
    public DateTimeOffset? LastLoginAt { get; set; }
    public DateTimeOffset? DeletedAt { get; set; }
}

public sealed class UserProfile : Entity
{
    public Guid UserId { get; set; }
    public string Theme { get; set; } = "system"; // system | light | dark
    public string Language { get; set; } = "vi";
    public string Timezone { get; set; } = "Asia/Ho_Chi_Minh";
    public int StartOfWeek { get; set; } = 1; // 0 sunday … 6 saturday
    public bool DenseMode { get; set; }
    public bool IsOnboarded { get; set; }
    public string? UseCase { get; set; }
    public string? JobRole { get; set; }
    public string GoalsJson { get; set; } = "[]";
    public bool TourCompleted { get; set; }
    public Guid? LastWorkspaceId { get; set; }
}

public sealed class AuthSession : Entity
{
    public Guid UserId { get; set; }
    public string RefreshTokenHash { get; set; } = "";
    public DateTimeOffset ExpiresAt { get; set; }
    public DateTimeOffset? RevokedAt { get; set; }
    public string? Ip { get; set; }
    public string? UserAgent { get; set; }
}

public sealed class AccountToken : Entity
{
    public Guid UserId { get; set; }
    public TokenPurpose Purpose { get; set; }
    public string CodeHash { get; set; } = "";
    public DateTimeOffset ExpiresAt { get; set; }
    public DateTimeOffset? ConsumedAt { get; set; }
    public int Attempts { get; set; }
}

public sealed class UserExternalLogin : Entity
{
    public Guid UserId { get; set; }
    public string Provider { get; set; } = ""; // google | github | gitlab | gitea
    public string Subject { get; set; } = "";
}
