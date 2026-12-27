using System.Reflection;
using System.Security.Claims;
using System.Linq.Expressions;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage.ValueConversion;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;

namespace TeamWorkspace.SharedKernel;

/// <summary>Mỗi module nghiệp vụ tự đăng ký service, mô hình dữ liệu và endpoint.</summary>
public interface IModule
{
    string Name { get; }
    void ConfigureServices(IServiceCollection services, IConfiguration config);
    void ConfigureModel(ModelBuilder model) { }
    void MapEndpoints(IEndpointRouteBuilder api);
}

public interface ICurrentUser
{
    Guid? UserId { get; }
    Guid RequiredUserId { get; }
    Guid? SessionId { get; }
    bool IsSystemAdmin { get; }
}

public sealed class HttpCurrentUser(IHttpContextAccessor accessor, IntegrationOptions? integration = null) : ICurrentUser
{
    private ClaimsPrincipal? User => accessor.HttpContext?.User;
    public Guid? UserId => Guid.TryParse(User?.FindFirstValue("sub") ?? User?.FindFirstValue(ClaimTypes.NameIdentifier), out var id) ? id : null;
    public Guid RequiredUserId => UserId ?? throw ApiException.Unauthorized();
    public Guid? SessionId => Guid.TryParse(User?.FindFirstValue("session_id") ?? User?.FindFirstValue("sid"), out var id) ? id : null;
    public bool IsSystemAdmin
    {
        get
        {
            if (User is null) return false;
            if (integration?.IsSkillBridge == true)
                return User.IsInRole("SUPER_ADMIN") || User.HasClaim(c => (c.Type == ClaimTypes.Role || c.Type == "role") && string.Equals(c.Value, "SUPER_ADMIN", StringComparison.OrdinalIgnoreCase));
            return User.IsInRole("admin");
        }
    }
}

public interface IDomainEvent;

public interface IEventHandler<in T> where T : IDomainEvent
{
    Task HandleAsync(T e, CancellationToken ct);
}

public interface IEventBus
{
    Task PublishAsync<T>(T e, CancellationToken ct = default) where T : IDomainEvent;
}

public sealed class InProcessEventBus(IServiceProvider sp, ILogger<InProcessEventBus> log) : IEventBus
{
    public async Task PublishAsync<T>(T e, CancellationToken ct = default) where T : IDomainEvent
    {
        foreach (var h in sp.GetServices<IEventHandler<T>>())
        {
            try { await h.HandleAsync(e, ct); }
            catch (Exception ex) { log.LogError(ex, "Event handler {Handler} failed for {Event}", h.GetType().Name, typeof(T).Name); }
        }
    }
}

public sealed class TwDbContext(
    DbContextOptions<TwDbContext> options,
    IEnumerable<IModule> modules,
    IWorkProjectionHook? projectionHook = null) : DbContext(options)
{
    public const string Schema = "tw";
    public const string MigrationsHistoryTable = "__TwMigrationsHistory";

    private static readonly string[] LongTextSuffixes = ["Html", "Json", "Text", "Content", "Body", "Description", "Query", "Filters", "Data"];
    private int _projectionDepth;

    /// <summary>When true, disables the projection hook for the current SaveChangesAsync (used during initial import / reconciliation).</summary>
    public bool SuppressProjection { get; set; }

    protected override void OnModelCreating(ModelBuilder model)
    {
        model.HasDefaultSchema(Schema);

        foreach (var asm in modules.Select(m => m.GetType().Assembly).Distinct())
            foreach (var type in asm.GetTypes().Where(t => t is { IsAbstract: false, IsClass: true } && t.IsSubclassOf(typeof(Entity))))
                model.Entity(type).ToTable(Pluralize(type.Name), Schema);

        foreach (var m in modules) m.ConfigureModel(model);

        foreach (var entity in model.Model.GetEntityTypes())
        {
            // External SkillBridge tables in schema "dbo" are managed by SkillBridge migrations; do not alter their conventions.
            if (string.Equals(entity.GetSchema(), "dbo", StringComparison.OrdinalIgnoreCase))
                continue;

            foreach (var fk in entity.GetForeignKeys()) fk.DeleteBehavior = DeleteBehavior.Restrict;

            foreach (var p in entity.GetProperties())
            {
                var t = Nullable.GetUnderlyingType(p.ClrType) ?? p.ClrType;
                if (t.IsEnum)
                    p.SetValueConverter((Microsoft.EntityFrameworkCore.Storage.ValueConversion.ValueConverter)Activator.CreateInstance(typeof(EnumToStringConverter<>).MakeGenericType(t))!);
                else if (t == typeof(string) && p.GetMaxLength() is null)
                {
                    if (LongTextSuffixes.Any(s => p.Name.EndsWith(s, StringComparison.Ordinal))) p.SetColumnType("nvarchar(max)");
                    else p.SetMaxLength(512);
                }
                else if (t == typeof(decimal) && p.GetPrecision() is null) { p.SetPrecision(18); p.SetScale(2); }
            }

            if (typeof(ISoftDelete).IsAssignableFrom(entity.ClrType))
            {
                var param = Expression.Parameter(entity.ClrType, "e");
                var body = Expression.Equal(Expression.Property(param, nameof(ISoftDelete.DeletedAt)), Expression.Constant(null, typeof(DateTimeOffset?)));
                entity.SetQueryFilter(Expression.Lambda(body, param));
            }
        }
    }

    public override async Task<int> SaveChangesAsync(CancellationToken ct = default)
    {
        var now = DateTimeOffset.UtcNow;
        foreach (var e in ChangeTracker.Entries<IUpdatable>().Where(e => e.State is EntityState.Added or EntityState.Modified))
            e.Entity.UpdatedAt = now;

        object? hookState = null;
        var runHook = projectionHook is not null && !SuppressProjection && _projectionDepth == 0;
        if (runHook)
        {
            _projectionDepth++;
            try
            {
                hookState = await projectionHook!.PrepareAsync(this, ct);
            }
            catch
            {
                _projectionDepth--;
                throw;
            }
        }

        try
        {
            var result = await base.SaveChangesAsync(ct);
            if (runHook && hookState is not null)
                await projectionHook!.AfterCommitAsync(hookState, ct);
            return result;
        }
        finally
        {
            if (runHook) _projectionDepth--;
        }
    }

    private static string Pluralize(string name) =>
        name.EndsWith("y", StringComparison.Ordinal) && !name.EndsWith("ay") && !name.EndsWith("ey") ? name[..^1] + "ies"
        : name.EndsWith("s", StringComparison.Ordinal) || name.EndsWith("x") ? name + "es" : name + "s";
}

public static class SharedKernelExtensions
{
    public static IServiceCollection AddSharedKernel(this IServiceCollection services)
    {
        services.AddHttpContextAccessor();
        services.AddScoped<ICurrentUser, HttpCurrentUser>();
        services.AddScoped<IEventBus, InProcessEventBus>();
        services.AddSingleton<DevMailbox>();
        services.AddSingleton<ISmtpSettingsProvider, ConfigSmtpSettingsProvider>();
        services.AddScoped<IEmailSender, SmtpEmailSender>();
        services.AddSingleton<IRealtimePusher, RealtimePusher>();
        return services;
    }

    public static (int Page, int PageSize) Paging(this HttpRequest r, int defaultSize = 50, int max = 200)
    {
        int.TryParse(r.Query["page"], out var page);
        int.TryParse(r.Query["pageSize"], out var size);
        return (Math.Max(page, 1), size <= 0 ? defaultSize : Math.Min(size, max));
    }
}
