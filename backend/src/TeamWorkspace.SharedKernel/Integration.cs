using Microsoft.Extensions.Configuration;

namespace TeamWorkspace.SharedKernel;

public enum IntegrationMode
{
    Standalone = 0,
    SkillBridge = 1,
}

public sealed class SkillBridgeJwtOptions
{
    public string Issuer { get; set; } = "DNTU.SkillBridge.Api";
    public string Audience { get; set; } = "DNTU.SkillBridge.Web";
    public string SigningKey { get; set; } = "";
}

public sealed class SkillBridgeConnectionOptions
{
    public string BaseUrl { get; set; } = "http://localhost:5017";
    public SkillBridgeJwtOptions Jwt { get; set; } = new();
}

public sealed class IntegrationOptions
{
    public IntegrationMode Mode { get; set; } = IntegrationMode.Standalone;
    public string ServiceKey { get; set; } = "";
    public int ReconcileIntervalSeconds { get; set; } = 60;
    public int WorkReconcileIntervalSeconds { get; set; } = 300;
    public SkillBridgeConnectionOptions SkillBridge { get; set; } = new();

    public bool IsSkillBridge => Mode == IntegrationMode.SkillBridge;

    public static IntegrationOptions FromConfiguration(IConfiguration config)
    {
        var opts = new IntegrationOptions();
        var section = config.GetSection("Integration");
        if (Enum.TryParse<IntegrationMode>(section["Mode"], ignoreCase: true, out var mode))
            opts.Mode = mode;
        opts.ServiceKey = section["ServiceKey"] ?? "";
        if (int.TryParse(section["ReconcileIntervalSeconds"], out var rSec) && rSec >= 5)
            opts.ReconcileIntervalSeconds = rSec;
        if (int.TryParse(section["WorkReconcileIntervalSeconds"], out var wSec) && wSec >= 15)
            opts.WorkReconcileIntervalSeconds = wSec;

        var sb = config.GetSection("SkillBridge");
        if (!string.IsNullOrWhiteSpace(sb["BaseUrl"]))
            opts.SkillBridge.BaseUrl = sb["BaseUrl"]!.TrimEnd('/');
        if (!string.IsNullOrWhiteSpace(sb["Jwt:Issuer"]))
            opts.SkillBridge.Jwt.Issuer = sb["Jwt:Issuer"]!;
        if (!string.IsNullOrWhiteSpace(sb["Jwt:Audience"]))
            opts.SkillBridge.Jwt.Audience = sb["Jwt:Audience"]!;
        if (!string.IsNullOrWhiteSpace(sb["Jwt:SigningKey"]))
            opts.SkillBridge.Jwt.SigningKey = sb["Jwt:SigningKey"]!;
        return opts;
    }
}

/// <summary>Hook invoked around TwDbContext.SaveChangesAsync to project linked WorkItems into dbo in the same transaction.</summary>
public interface IWorkProjectionHook
{
    Task<object?> PrepareAsync(TwDbContext db, CancellationToken ct);
    Task AfterCommitAsync(object? state, CancellationToken ct);
}

/// <summary>Synchronizes user identity and active status from SkillBridge dbo.users into tw.Users.</summary>
public interface ISkillBridgeIdentitySync
{
    Task<bool> EnsureUserAndCheckActiveAsync(Guid userId, CancellationToken ct);
    void InvalidateUser(Guid userId);
}

/// <summary>Triggers on-demand project/member reconciliation for a user (e.g., immediately after login).</summary>
public interface ISkillBridgeProjectSync
{
    Task EnsureForUserAsync(Guid userId, CancellationToken ct);
}
