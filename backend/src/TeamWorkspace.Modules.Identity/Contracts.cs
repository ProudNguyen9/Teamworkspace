using System.Text.Json.Serialization;

namespace TeamWorkspace.Modules.Identity;

/// <summary>Envelope giữ tương thích với client auth của SkillBridge: { data }.</summary>
public sealed record ApiEnvelope<T>(T Data);

public sealed record RegisterRequest(string Email, string DisplayName, string Password, string AccountType, string? StudentCode = null, string? LecturerCode = null, string? CompanyName = null, string? TaxCode = null, string? PhoneNumber = null);

public sealed record LoginRequest(string Email, string Password);

public sealed record GoogleLoginRequest(string Credential, string? TargetRole = null);

public sealed record AuthProvidersResponse(bool GoogleEnabled, string? GoogleClientId, string Mode = "Standalone");

public sealed record RefreshRequest(string RefreshToken);

public sealed record EmailRequest(string Email);

public sealed record VerifyEmailRequest(string Email, string Otp);

public sealed record ResetPasswordRequest(string Token, string NewPassword);

public sealed record ChangePasswordRequest(string CurrentPassword, string NewPassword);

public sealed record MagicLinkRequest(string Email, string? AccountType = null, string? DisplayName = null);

public sealed record AuthTokens(
    string AccessToken, DateTimeOffset AccessTokenExpiresAt,
    string RefreshToken, DateTimeOffset RefreshTokenExpiresAt,
    Guid SessionId, bool IsNewUser, bool RequiresVerification);

public sealed record MeResponse(
    Guid Id, string Email, string DisplayName, string AccountKind,
    string? StudentCode, string? LecturerCode, string? CompanyName, string? AvatarUrl,
    bool EmailVerified, bool IsSystemAdmin, MeProfileResponse Profile,
    IReadOnlyList<MembershipInfo> Workspaces, IReadOnlyList<MembershipInfo> Projects);

public sealed record MeProfileResponse(string Theme, string Language, string Timezone, int StartOfWeek, bool DenseMode, bool IsOnboarded, string? UseCase, string? JobRole, IReadOnlyList<string> Goals, bool TourCompleted, Guid? LastWorkspaceId = null);

/// <summary>membership nhúng vào /me để FE dựng CASL ability.</summary>
public sealed record MembershipInfo(Guid Id, string Name, string SlugOrKey, string Role);

public sealed record SessionInfo(Guid Id, DateTimeOffset CreatedAt, DateTimeOffset ExpiresAt, bool IsCurrent, string? Ip = null, string? UserAgent = null, DateTimeOffset? RevokedAt = null);

public sealed record UpdateProfileRequest(string? DisplayName = null, string? AvatarUrl = null, string? PhoneNumber = null);

public sealed record UpdatePreferencesRequest(string? Theme = null, string? Language = null, string? Timezone = null, int? StartOfWeek = null, bool? DenseMode = null);

public sealed record OnboardingRequest(string? UseCase = null, string? JobRole = null, string[]? Goals = null, bool Completed = true);

public sealed record AdminUserSummary(Guid Id, string Email, string DisplayName, string AccountKind, bool IsActive, bool EmailVerified, DateTimeOffset CreatedAt, DateTimeOffset? LastLoginAt = null);

public sealed record AdminUpdateUserRequest(bool? IsActive = null, bool? IsSystemAdmin = null, string? DisplayName = null);

[JsonSourceGenerationOptions(PropertyNamingPolicy = JsonKnownNamingPolicy.CamelCase)]
[JsonSerializable(typeof(ApiEnvelope<AuthTokens>))]
public sealed partial class IdentityJsonContext : JsonSerializerContext;
