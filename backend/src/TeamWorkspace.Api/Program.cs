using System.Text.Json.Serialization;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using StackExchange.Redis;
using TeamWorkspace.Api;
using TeamWorkspace.Modules.Identity;
using TeamWorkspace.SharedKernel;

var builder = WebApplication.CreateBuilder(args);

// ---- modules ----
var modules = new IModule[]
{
    new IdentityModule(),
    new TeamWorkspace.Modules.Workspaces.WorkspacesModule(),
    new TeamWorkspace.Modules.Work.WorkModule(),
    new TeamWorkspace.Modules.Collab.CollabModule(),
    new TeamWorkspace.Modules.Platform.PlatformModule(),
    new TeamWorkspace.Modules.IotLab.IotLabModule(),
};
foreach (var m in modules) builder.Services.AddSingleton<IModule>(m);
foreach (var m in modules) m.ConfigureServices(builder.Services, builder.Configuration);

builder.Services.AddSharedKernel();
builder.Services.AddDbContext<TwDbContext>(o =>
    o.UseSqlServer(builder.Configuration.GetConnectionString("Default")
        ?? "Server=(localdb)\\MSSQLLocalDB;Database=DNTUTeamWorkspace;Trusted_Connection=True;Encrypt=False;TrustServerCertificate=True",
        b => b.MigrationsAssembly("TeamWorkspace.Api")));

builder.Services.AddSingleton<IConnectionMultiplexer>(_ =>
    ConnectionMultiplexer.Connect(builder.Configuration.GetConnectionString("Redis") ?? "localhost:6379,abortConnect=false"));

// ---- auth ----
builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(o =>
    {
        // SignalR websocket không gửi được header — nhận token qua query string cho /hubs
        o.Events = new Microsoft.AspNetCore.Authentication.JwtBearer.JwtBearerEvents
        {
            OnMessageReceived = ctx =>
            {
                if (ctx.HttpContext.Request.Path.StartsWithSegments("/hubs")
                    && ctx.Request.Query.TryGetValue("access_token", out var token))
                    ctx.Token = token;
                return Task.CompletedTask;
            },
        };
    });
builder.Services.AddOptions<Microsoft.AspNetCore.Authentication.JwtBearer.JwtBearerOptions>(JwtBearerDefaults.AuthenticationScheme)
    .Configure<TokenService>((o, ts) => o.TokenValidationParameters = ts.ValidationParameters());
builder.Services.AddAuthorization();
builder.Services.ConfigureHttpJsonOptions(o => o.SerializerOptions.NumberHandling = JsonNumberHandling.Strict);
builder.Services.AddOpenApi();
builder.Services.AddCors(o => o.AddDefaultPolicy(p => p
    .WithOrigins((builder.Configuration["Frontend:Origins"] ?? "http://localhost:5173").Split(',', StringSplitOptions.TrimEntries))
    .AllowAnyHeader().AllowAnyMethod().AllowCredentials()));
builder.Services.AddSignalR();

var app = builder.Build();

// ---- database: tự migrate, retry khi SQL chưa sẵn sàng (production container start) ----
using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<TwDbContext>();
    const int maxAttempts = 10;
    for (var attempt = 1; ; attempt++)
    {
        try
        {
            await db.Database.MigrateAsync();
            break;
        }
        catch (Exception) when (attempt < maxAttempts)
        {
            await Task.Delay(TimeSpan.FromSeconds(Math.Min(5 * attempt, 20)));
        }
    }
    if (app.Environment.IsDevelopment())
        await DevSeed.EnsureAsync(scope.ServiceProvider, db);
    else
        await SeedAdmin.EnsureAsync(scope.ServiceProvider, db, app.Configuration);
}

app.UseApiErrors();
app.UseCors();
app.UseAuthentication();
app.UseAuthorization();
app.MapOpenApi();

app.MapGet("/health", () => Results.Ok(new { status = "ok", at = DateTimeOffset.UtcNow })).WithTags("System");
app.MapHub<TeamWorkspace.SharedKernel.NotificationsHub>("/hubs/notifications");

foreach (var m in modules) m.MapEndpoints(app);

// dev-only: xem hộp thư ảo + reset db
if (app.Environment.IsDevelopment())
{
    var dev = app.MapGroup("/dev").WithTags("Dev");
    dev.MapGet("/mailbox/{email}", (string email, DevMailbox box) => Results.Ok(box.For(email)));
    dev.MapPost("/reset", async (TwDbContext db, IServiceProvider sp) =>
    {
        await db.Database.EnsureDeletedAsync();
        await db.Database.MigrateAsync();
        await DevSeed.EnsureAsync(sp, db);
        return Results.Ok(new { reset = true });
    });
}

app.Run();

public partial class Program;
