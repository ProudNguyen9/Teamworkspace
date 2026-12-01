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
        var sp = builder.Services.BuildServiceProvider();
        o.TokenValidationParameters = sp.GetRequiredService<TokenService>().ValidationParameters();
    });
builder.Services.AddAuthorization();
builder.Services.AddOpenApi();
builder.Services.AddCors(o => o.AddDefaultPolicy(p => p
    .WithOrigins((builder.Configuration["Frontend:Origins"] ?? "http://localhost:5173").Split(',', StringSplitOptions.TrimEntries))
    .AllowAnyHeader().AllowAnyMethod().AllowCredentials()));
builder.Services.AddSignalR();

var app = builder.Build();

// ---- database: dev tự migrate ----
using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<TwDbContext>();
    await db.Database.MigrateAsync();
    if (app.Environment.IsDevelopment())
        await DevSeed.EnsureAsync(scope.ServiceProvider, db);
}

app.UseApiErrors();
app.UseCors();
app.UseAuthentication();
app.UseAuthorization();
app.MapOpenApi();

app.MapGet("/health", () => Results.Ok(new { status = "ok", at = DateTimeOffset.UtcNow })).WithTags("System");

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
