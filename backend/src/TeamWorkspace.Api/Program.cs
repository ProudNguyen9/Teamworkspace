using System.Security.Claims;
using System.Text;
using System.Text.Json.Serialization;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using StackExchange.Redis;
using TeamWorkspace.Api;
using TeamWorkspace.Modules.Identity;
using TeamWorkspace.SharedKernel;

var builder = WebApplication.CreateBuilder(args);
var integrationOpts = IntegrationOptions.FromConfiguration(builder.Configuration);

// ---- modules ----
var modules = new IModule[]
{
    new IdentityModule(),
    new TeamWorkspace.Modules.Workspaces.WorkspacesModule(),
    new TeamWorkspace.Modules.Work.WorkModule(),
    new TeamWorkspace.Modules.Collab.CollabModule(),
    new TeamWorkspace.Modules.Platform.PlatformModule(),
    new TeamWorkspace.Modules.IotLab.IotLabModule(),
    new TeamWorkspace.Modules.NetLab.NetLabModule(),
    new TeamWorkspace.Modules.SkillBridgeLink.SkillBridgeLinkModule(),
};
foreach (var m in modules) builder.Services.AddSingleton<IModule>(m);
foreach (var m in modules) m.ConfigureServices(builder.Services, builder.Configuration);

builder.Services.AddSharedKernel();
builder.Services.AddDbContext<TwDbContext>(o =>
    o.UseSqlServer(builder.Configuration.GetConnectionString("Default")
        ?? "Server=(localdb)\\MSSQLLocalDB;Database=DNTUTeamWorkspace;Trusted_Connection=True;Encrypt=False;TrustServerCertificate=True",
        b => b.MigrationsAssembly("TeamWorkspace.Api")
              .MigrationsHistoryTable(TwDbContext.MigrationsHistoryTable, TwDbContext.Schema)));

builder.Services.AddSingleton<IConnectionMultiplexer>(_ =>
    ConnectionMultiplexer.Connect(builder.Configuration.GetConnectionString("Redis") ?? "localhost:6379,abortConnect=false"));

// ---- auth ----
builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(o =>
    {
        o.MapInboundClaims = false;
        o.Events = new JwtBearerEvents
        {
            // SignalR websocket không gửi được header — nhận token qua query string cho /hubs
            OnMessageReceived = ctx =>
            {
                if (ctx.HttpContext.Request.Path.StartsWithSegments("/hubs")
                    && ctx.Request.Query.TryGetValue("access_token", out var token))
                    ctx.Token = token;
                return Task.CompletedTask;
            },
            OnTokenValidated = async ctx =>
            {
                if (!integrationOpts.IsSkillBridge) return;
                var rawSub = ctx.Principal?.FindFirstValue("sub") ?? ctx.Principal?.FindFirstValue(ClaimTypes.NameIdentifier);
                if (!Guid.TryParse(rawSub, out var userId))
                {
                    ctx.Fail("Invalid subject claim.");
                    return;
                }
                var idSync = ctx.HttpContext.RequestServices.GetService<ISkillBridgeIdentitySync>();
                if (idSync is not null && !await idSync.EnsureUserAndCheckActiveAsync(userId, ctx.HttpContext.RequestAborted))
                {
                    ctx.Fail("User account is inactive or missing.");
                }
            },
        };
    });
builder.Services.AddOptions<JwtBearerOptions>(JwtBearerDefaults.AuthenticationScheme)
    .Configure<TokenService>((o, ts) =>
    {
        if (integrationOpts.IsSkillBridge)
        {
            var sbJwt = integrationOpts.SkillBridge.Jwt;
            if (string.IsNullOrWhiteSpace(sbJwt.SigningKey) || sbJwt.SigningKey.Length < 32)
                throw new InvalidOperationException("Integration:Mode=SkillBridge requires SkillBridge:Jwt:SigningKey (>= 32 chars).");
            o.TokenValidationParameters = new TokenValidationParameters
            {
                ValidateIssuer = true, ValidIssuer = sbJwt.Issuer,
                ValidateAudience = true, ValidAudience = sbJwt.Audience,
                ValidateIssuerSigningKey = true,
                IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(sbJwt.SigningKey)),
                ValidateLifetime = true,
                ClockSkew = TimeSpan.FromSeconds(30),
                NameClaimType = "sub",
                RoleClaimType = ClaimTypes.Role,
            };
        }
        else
        {
            o.TokenValidationParameters = ts.ValidationParameters();
        }
    });
builder.Services.AddAuthorization();
builder.Services.ConfigureHttpJsonOptions(o => o.SerializerOptions.NumberHandling = JsonNumberHandling.Strict);
builder.Services.AddOpenApi();
builder.Services.AddCors(o => o.AddDefaultPolicy(p => p
    .WithOrigins((builder.Configuration["Frontend:Origins"] ?? "http://localhost:5173").Split(',', StringSplitOptions.TrimEntries))
    .AllowAnyHeader().AllowAnyMethod().AllowCredentials()));
builder.Services.AddSignalR();

var app = builder.Build();

// ---- database: safety checks + tự migrate, retry khi SQL chưa sẵn sàng ----
using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<TwDbContext>();
    const int maxAttempts = 10;
    for (var attempt = 1; ; attempt++)
    {
        try
        {
            // Safety guard: refuse to start Standalone mode against a SkillBridge database.
            if (await db.Database.CanConnectAsync())
            {
                var conn = db.Database.GetDbConnection();
                var closeAfter = conn.State != System.Data.ConnectionState.Open;
                if (closeAfter) await conn.OpenAsync();
                try
                {
                    using var cmd = conn.CreateCommand();
                    // Distinguish a real SkillBridge database from a legacy pre-tw Standalone TeamWorkspace DB.
                    cmd.CommandText = "SELECT CASE WHEN OBJECT_ID(N'[dbo].[users]', N'U') IS NOT NULL AND OBJECT_ID(N'[dbo].[student_profiles]', N'U') IS NOT NULL AND OBJECT_ID(N'[dbo].[project_tasks]', N'U') IS NOT NULL THEN 1 ELSE 0 END";
                    var hasSbUsers = Convert.ToInt32(await cmd.ExecuteScalarAsync()) == 1;
                    if (!integrationOpts.IsSkillBridge && hasSbUsers)
                        throw new InvalidOperationException("REFUSING TO START: Integration:Mode=Standalone detected SkillBridge tables ([dbo].[users], [dbo].[student_profiles], [dbo].[project_tasks]). Set Integration:Mode=SkillBridge or point to a standalone DB.");
                    if (integrationOpts.IsSkillBridge && !hasSbUsers)
                        throw new InvalidOperationException("REFUSING TO START: Integration:Mode=SkillBridge requires SkillBridge tables ([dbo].[users], [dbo].[student_profiles], [dbo].[project_tasks]) in the target database.");
                }
                finally
                {
                    if (closeAfter) await conn.CloseAsync();
                }
            }

            if (integrationOpts.IsSkillBridge)
            {
                // In SkillBridge mode, the SQL login has NO DDL rights on [dbo] and [dbo].[users]/[projects] already exist.
                // Bootstrap schema [tw] directly from the current EF model if [tw].[Users] does not exist yet,
                // otherwise apply only newer migrations targeting [tw].
                var conn = db.Database.GetDbConnection();
                var closeAfter = conn.State != System.Data.ConnectionState.Open;
                if (closeAfter) await conn.OpenAsync();
                try
                {
                    using var cmd = conn.CreateCommand();
                    cmd.CommandText = "SELECT CASE WHEN OBJECT_ID(N'[tw].[Users]', N'U') IS NOT NULL THEN 1 ELSE 0 END";
                    var hasTwUsers = Convert.ToInt32(await cmd.ExecuteScalarAsync()) == 1;
                    if (!hasTwUsers)
                    {
                        using var ensureSchema = conn.CreateCommand();
                        ensureSchema.CommandText = $"IF SCHEMA_ID(N'{TwDbContext.Schema}') IS NULL EXEC(N'CREATE SCHEMA [{TwDbContext.Schema}]');";
                        await ensureSchema.ExecuteNonQueryAsync();

                        var script = db.Database.GenerateCreateScript();
                        foreach (var batch in System.Text.RegularExpressions.Regex.Split(script, @"^\s*GO\s*$", System.Text.RegularExpressions.RegexOptions.Multiline | System.Text.RegularExpressions.RegexOptions.IgnoreCase))
                        {
                            var sql = batch.Trim();
                            if (sql.Length == 0) continue;
                            using var bcmd = conn.CreateCommand();
                            bcmd.CommandText = sql;
                            await bcmd.ExecuteNonQueryAsync();
                        }

                        using var histCmd = conn.CreateCommand();
                        histCmd.CommandText = $"""
                            IF OBJECT_ID(N'[{TwDbContext.Schema}].[{TwDbContext.MigrationsHistoryTable}]', N'U') IS NULL
                            CREATE TABLE [{TwDbContext.Schema}].[{TwDbContext.MigrationsHistoryTable}] (
                                [MigrationId] nvarchar(150) NOT NULL PRIMARY KEY,
                                [ProductVersion] nvarchar(32) NOT NULL
                            );
                            """;
                        await histCmd.ExecuteNonQueryAsync();

                        var efVersion = typeof(DbContext).Assembly.GetName().Version?.ToString(3) ?? "10.0.11";
                        foreach (var migId in db.Database.GetMigrations())
                        {
                            using var ins = conn.CreateCommand();
                            ins.CommandText = $"IF NOT EXISTS (SELECT 1 FROM [{TwDbContext.Schema}].[{TwDbContext.MigrationsHistoryTable}] WHERE [MigrationId] = @id) INSERT INTO [{TwDbContext.Schema}].[{TwDbContext.MigrationsHistoryTable}] ([MigrationId], [ProductVersion]) VALUES (@id, @v);";
                            var pId = ins.CreateParameter(); pId.ParameterName = "@id"; pId.Value = migId; ins.Parameters.Add(pId);
                            var pV = ins.CreateParameter(); pV.ParameterName = "@v"; pV.Value = efVersion; ins.Parameters.Add(pV);
                            await ins.ExecuteNonQueryAsync();
                        }
                    }
                    else
                    {
                        await db.Database.MigrateAsync();
                    }
                }
                finally
                {
                    if (closeAfter) await conn.CloseAsync();
                }
            }
            else
            {
                await db.Database.MigrateAsync();
            }
            break;
        }
        catch (InvalidOperationException) { throw; }
        catch (Exception) when (attempt < maxAttempts)
        {
            await Task.Delay(TimeSpan.FromSeconds(Math.Min(5 * attempt, 20)));
        }
    }
    if (!integrationOpts.IsSkillBridge)
    {
        if (app.Environment.IsDevelopment())
            await DevSeed.EnsureAsync(scope.ServiceProvider, db);
        else
            await SeedAdmin.EnsureAsync(scope.ServiceProvider, db, app.Configuration);
    }
}

app.UseApiErrors();
app.UseCors();
app.UseAuthentication();
app.UseAuthorization();
app.MapOpenApi();

app.MapGet("/health", () => Results.Ok(new { status = "ok", mode = integrationOpts.Mode.ToString(), at = DateTimeOffset.UtcNow })).WithTags("System");
app.MapHub<TeamWorkspace.SharedKernel.NotificationsHub>("/hubs/notifications");

foreach (var m in modules) m.MapEndpoints(app);

// dev-only (CHỈ ở chế độ Standalone): xem hộp thư ảo + reset db
if (app.Environment.IsDevelopment() && !integrationOpts.IsSkillBridge)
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
