using System.Net.Http.Json;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using TeamWorkspace.Modules.Workspaces;
using TeamWorkspace.SharedKernel;

namespace TeamWorkspace.Modules.Platform;

public sealed record WebhookRequest(string Url, bool? OnItemCreated, bool? OnItemUpdated, bool? OnItemDeleted, bool? OnComment);
public sealed record TokenCreateRequest(string Name, int? ExpiresInDays);

public sealed class WebhookDispatcher(TwDbContext db, IHttpClientFactory http)
{
    public async Task DispatchAsync(Guid workspaceId, string eventType, object payload, CancellationToken ct)
    {
        var hooks = await db.Set<Webhook>().Where(w => w.WorkspaceId == workspaceId && w.IsActive).ToListAsync(ct);
        hooks = eventType switch
        {
            "item.created" => hooks.Where(h => h.OnItemCreated).ToList(),
            "item.updated" => hooks.Where(h => h.OnItemUpdated).ToList(),
            "item.deleted" => hooks.Where(h => h.OnItemDeleted).ToList(),
            "comment.created" => hooks.Where(h => h.OnComment).ToList(),
            _ => hooks,
        };
        var client = http.CreateClient();
        client.Timeout = TimeSpan.FromSeconds(10);
        foreach (var hook in hooks)
        {
            var body = JsonSerializer.Serialize(new { type = eventType, timestamp = DateTimeOffset.UtcNow, data = payload });
            var sig = Convert.ToHexString(HMACSHA256.HashData(Encoding.UTF8.GetBytes(hook.Secret), Encoding.UTF8.GetBytes(body))).ToLowerInvariant();
            var delivery = new WebhookDelivery { WebhookId = hook.Id, EventType = eventType, PayloadJson = body };
            try
            {
                var req = new HttpRequestMessage(HttpMethod.Post, hook.Url) { Content = new StringContent(body, Encoding.UTF8, "application/json") };
                req.Headers.Add("X-TW-Event", eventType);
                req.Headers.Add("X-TW-Signature", sig);
                var res = await client.SendAsync(req, ct);
                delivery.StatusCode = (int)res.StatusCode;
                delivery.Success = res.IsSuccessStatusCode;
            }
            catch (Exception ex) { delivery.Error = ex.Message[..Math.Min(300, ex.Message.Length)]; }
            db.Add(delivery);
        }
        await db.SaveChangesAsync(ct);
    }
}

public sealed class PlatformModule : IModule
{
    public string Name => "Platform";

    public void ConfigureServices(IServiceCollection services, IConfiguration config)
    {
        services.AddHttpClient();
        services.AddScoped<WebhookDispatcher>();
        services.AddScoped<IEventHandler<WorkItemEvent>, WebhookEventHandlers>();
        services.AddScoped<IEventHandler<CommentEvent>, WebhookEventHandlers>();
    }

    public void ConfigureModel(ModelBuilder model)
    {
        model.Entity<FileAsset>(e => e.HasIndex(f => f.WorkspaceId));
        model.Entity<Webhook>(e => e.HasIndex(w => w.WorkspaceId));
        model.Entity<WebhookDelivery>(e => e.HasIndex(d => d.WebhookId));
        model.Entity<ApiToken>(e => e.HasIndex(t => t.TokenHash).IsUnique());
    }

    public void MapEndpoints(IEndpointRouteBuilder root)
    {
        var ws = root.MapGroup("/api/v1/workspaces/{slug}").WithTags("Platform").RequireAuthorization();

        // ---------- files ----------
        ws.MapPost("/files", async (string slug, HttpRequest req, ICurrentUser me, TwDbContext db, IWebHostEnvironment env, CancellationToken ct) =>
        {
            var uid = me.RequiredUserId;
            var (w, _) = await WsAccess.RequireAsync(db, slug, uid, WsRole.Guest, ct);
            if (!req.HasFormContentType || req.Form.Files.Count == 0) throw ApiException.BadRequest("Không có file.");
            var file = req.Form.Files[0];
            if (file.Length > 25 * 1024 * 1024) throw ApiException.BadRequest("File tối đa 25MB.");
            var dir = Path.Combine(env.ContentRootPath, "storage", w.Id.ToString());
            Directory.CreateDirectory(dir);
            var asset = new FileAsset
            {
                WorkspaceId = w.Id, FileName = Path.GetFileName(file.FileName), ContentType = file.ContentType,
                Size = file.Length, StoragePath = Path.Combine(dir, Guid.NewGuid().ToString("N")), UploadedBy = uid,
            };
            await using (var fs = File.Create(asset.StoragePath)) await file.CopyToAsync(fs, ct);
            db.Add(asset);
            await db.SaveChangesAsync(ct);
            return Results.Created("", new { asset.Id, asset.FileName, asset.ContentType, asset.Size });
        }).DisableAntiforgery();

        root.MapGet("/api/v1/files/{id:guid}", async (Guid id, TwDbContext db, ICurrentUser me, CancellationToken ct) =>
        {
            
            var asset = await db.Set<FileAsset>().FirstOrDefaultAsync(f => f.Id == id, ct);
            if (asset is null || !File.Exists(asset.StoragePath)) return Results.NotFound();
            if (!await db.Set<WorkspaceMember>().AnyAsync(m => m.WorkspaceId == asset.WorkspaceId && m.UserId == me.RequiredUserId, ct))
                return Results.Forbid();
            return Results.File(File.OpenRead(asset.StoragePath), asset.ContentType, asset.FileName);
        }).RequireAuthorization();

        // attachments
        ws.MapPost("/projects/{pid:guid}/items/{iid:guid}/attachments", async (string slug, Guid pid, Guid iid, HttpRequest req, ICurrentUser me, TwDbContext db, IWebHostEnvironment env, CancellationToken ct) =>
        {
            var uid = me.RequiredUserId;
            var (_, p, _, _) = await Modules.Work.ProjectAccess.RequireWriteAsync(db, slug, pid, uid, ct);
            if (!await db.Set<Modules.Work.WorkItem>().AnyAsync(i => i.Id == iid && i.ProjectId == pid, ct)) throw ApiException.NotFound();
            if (!req.HasFormContentType || req.Form.Files.Count == 0) throw ApiException.BadRequest("Không có file.");
            var file = req.Form.Files[0];
            if (file.Length > 25 * 1024 * 1024) throw ApiException.BadRequest("File tối đa 25MB.");
            var dir = Path.Combine(env.ContentRootPath, "storage", p.WorkspaceId.ToString());
            Directory.CreateDirectory(dir);
            var asset = new FileAsset
            {
                WorkspaceId = p.WorkspaceId, FileName = Path.GetFileName(file.FileName), ContentType = file.ContentType,
                Size = file.Length, StoragePath = Path.Combine(dir, Guid.NewGuid().ToString("N")), UploadedBy = uid,
            };
            await using (var fs = File.Create(asset.StoragePath)) await file.CopyToAsync(fs, ct);
            db.Add(asset);
            db.Add(new ItemAttachment { ItemId = iid, AssetId = asset.Id });
            await db.SaveChangesAsync(ct);
            return Results.Created("", new { asset.Id, asset.FileName, asset.ContentType, asset.Size });
        }).DisableAntiforgery();

        ws.MapGet("/projects/{pid:guid}/items/{iid:guid}/attachments", async (string slug, Guid pid, Guid iid, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            await Modules.Work.ProjectAccess.RequireReadAsync(db, slug, pid, me.RequiredUserId, ct);
            var rows = await (from a in db.Set<ItemAttachment>().Where(x => x.ItemId == iid)
                              join f in db.Set<FileAsset>() on a.AssetId equals f.Id
                              select new { a.Id, assetId = f.Id, f.FileName, f.ContentType, f.Size, a.CreatedAt }).ToListAsync(ct);
            return Results.Ok(rows);
        });

        ws.MapDelete("/attachments/{aid:guid}", async (string slug, Guid aid, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            await WsAccess.RequireAsync(db, slug, me.RequiredUserId, WsRole.Member, ct);
            var a = await db.Set<ItemAttachment>().FirstOrDefaultAsync(x => x.Id == aid, ct) ?? throw ApiException.NotFound();
            a.DeletedAt = DateTimeOffset.UtcNow;
            await db.SaveChangesAsync(ct);
            return Results.NoContent();
        });

        // ---------- export ----------
        ws.MapGet("/projects/{pid:guid}/export", async (string slug, Guid pid, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var (_, p, _, _) = await Modules.Work.ProjectAccess.RequireReadAsync(db, slug, pid, me.RequiredUserId, ct);
            var states = await db.Set<Modules.Work.WorkflowState>().Where(s => s.ProjectId == pid).ToDictionaryAsync(s => s.Id, s => s.Name, ct);
            var items = await db.Set<Modules.Work.WorkItem>().Where(i => i.ProjectId == pid && i.ArchivedAt == null).OrderBy(i => i.Sequence).ToListAsync(ct);
            var sb = new StringBuilder("key,title,state,priority,start_date,due_date,created_at\n");
            foreach (var i in items)
            {
                string Esc(string s) => "\"" + s.Replace("\"", "\"\"") + "\"";
                sb.AppendLine($"{p.Key}-{i.Sequence},{Esc(i.Title)},{Esc(states.GetValueOrDefault(i.StateId, ""))},{i.Priority},{i.StartDate},{i.DueDate},{i.CreatedAt:yyyy-MM-dd}");
            }
            return Results.File(Encoding.UTF8.GetPreamble().Concat(Encoding.UTF8.GetBytes(sb.ToString())).ToArray(), "text/csv", $"{p.Key}-export.csv");
        });

        // ---------- webhooks ----------
        ws.MapGet("/webhooks", async (string slug, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var (w, _) = await WsAccess.RequireAsync(db, slug, me.RequiredUserId, WsRole.Admin, ct);
            return Results.Ok(await db.Set<Webhook>().Where(x => x.WorkspaceId == w.Id).Select(x => new
            { x.Id, x.Url, x.IsActive, x.OnItemCreated, x.OnItemUpdated, x.OnItemDeleted, x.OnComment, x.CreatedAt }).ToListAsync(ct));
        });

        ws.MapPost("/webhooks", async (string slug, WebhookRequest r, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var (w, _) = await WsAccess.RequireAsync(db, slug, me.RequiredUserId, WsRole.Admin, ct);
            var v = new Validation().Url(r.Url); v.ThrowIfInvalid();
            var hook = new Webhook
            {
                WorkspaceId = w.Id, Url = r.Url.Trim(), Secret = Hashes.RandomToken(24),
                OnItemCreated = r.OnItemCreated ?? true, OnItemUpdated = r.OnItemUpdated ?? true,
                OnItemDeleted = r.OnItemDeleted ?? false, OnComment = r.OnComment ?? false,
            };
            db.Add(hook);
            await db.SaveChangesAsync(ct);
            return Results.Created("", new { hook.Id, hook.Url, secret = hook.Secret });
        });

        ws.MapPatch("/webhooks/{wid:guid}", async (string slug, Guid wid, WebhookRequest r, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var (w, _) = await WsAccess.RequireAsync(db, slug, me.RequiredUserId, WsRole.Admin, ct);
            var hook = await db.Set<Webhook>().FirstOrDefaultAsync(x => x.Id == wid && x.WorkspaceId == w.Id, ct) ?? throw ApiException.NotFound();
            if (!string.IsNullOrWhiteSpace(r.Url)) hook.Url = r.Url.Trim();
            if (r.OnItemCreated is not null) hook.OnItemCreated = r.OnItemCreated.Value;
            if (r.OnItemUpdated is not null) hook.OnItemUpdated = r.OnItemUpdated.Value;
            if (r.OnItemDeleted is not null) hook.OnItemDeleted = r.OnItemDeleted.Value;
            if (r.OnComment is not null) hook.OnComment = r.OnComment.Value;
            await db.SaveChangesAsync(ct);
            return Results.NoContent();
        });

        ws.MapPost("/webhooks/{wid:guid}/regenerate-secret", async (string slug, Guid wid, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var (w, _) = await WsAccess.RequireAsync(db, slug, me.RequiredUserId, WsRole.Admin, ct);
            var hook = await db.Set<Webhook>().FirstOrDefaultAsync(x => x.Id == wid && x.WorkspaceId == w.Id, ct) ?? throw ApiException.NotFound();
            hook.Secret = Hashes.RandomToken(24);
            await db.SaveChangesAsync(ct);
            return Results.Ok(new { secret = hook.Secret });
        });

        ws.MapPost("/webhooks/{wid:guid}/toggle", async (string slug, Guid wid, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var (w, _) = await WsAccess.RequireAsync(db, slug, me.RequiredUserId, WsRole.Admin, ct);
            var hook = await db.Set<Webhook>().FirstOrDefaultAsync(x => x.Id == wid && x.WorkspaceId == w.Id, ct) ?? throw ApiException.NotFound();
            hook.IsActive = !hook.IsActive;
            await db.SaveChangesAsync(ct);
            return Results.Ok(new { hook.IsActive });
        });

        ws.MapDelete("/webhooks/{wid:guid}", async (string slug, Guid wid, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var (w, _) = await WsAccess.RequireAsync(db, slug, me.RequiredUserId, WsRole.Admin, ct);
            var hook = await db.Set<Webhook>().FirstOrDefaultAsync(x => x.Id == wid && x.WorkspaceId == w.Id, ct) ?? throw ApiException.NotFound();
            hook.DeletedAt = DateTimeOffset.UtcNow;
            await db.SaveChangesAsync(ct);
            return Results.NoContent();
        });

        ws.MapGet("/webhooks/{wid:guid}/deliveries", async (string slug, Guid wid, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            await WsAccess.RequireAsync(db, slug, me.RequiredUserId, WsRole.Admin, ct);
            return Results.Ok(await db.Set<WebhookDelivery>().Where(d => d.WebhookId == wid).OrderByDescending(d => d.CreatedAt).Take(50)
                .Select(d => new { d.Id, d.EventType, d.StatusCode, d.Success, d.Error, d.CreatedAt }).ToListAsync(ct));
        });

        // ---------- api tokens ----------
        ws.MapGet("/api-tokens", async (string slug, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var (w, _) = await WsAccess.RequireAsync(db, slug, me.RequiredUserId, WsRole.Guest, ct);
            return Results.Ok(await db.Set<ApiToken>().Where(t => t.WorkspaceId == w.Id && t.UserId == me.RequiredUserId)
                .Select(t => new { t.Id, t.Name, t.Prefix, t.ExpiresAt, t.LastUsedAt, t.CreatedAt }).ToListAsync(ct));
        });

        ws.MapPost("/api-tokens", async (string slug, TokenCreateRequest r, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var uid = me.RequiredUserId;
            var (w, _) = await WsAccess.RequireAsync(db, slug, uid, WsRole.Guest, ct);
            new Validation().Required(r.Name, "name", "Tên token", 80, 2).ThrowIfInvalid();
            var token = "twt_" + Hashes.RandomToken(32);
            var t = new ApiToken
            {
                WorkspaceId = w.Id, UserId = uid, Name = r.Name.Trim(), TokenHash = Hashes.Sha256(token),
                Prefix = token[..10], ExpiresAt = r.ExpiresInDays is not null ? DateTimeOffset.UtcNow.AddDays(r.ExpiresInDays.Value) : null,
            };
            db.Add(t);
            await db.SaveChangesAsync(ct);
            return Results.Created("", new { t.Id, t.Name, token, warning = "Token chỉ hiển thị một lần, hãy lưu lại." });
        });

        ws.MapDelete("/api-tokens/{tid:guid}", async (string slug, Guid tid, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var t = await db.Set<ApiToken>().FirstOrDefaultAsync(x => x.Id == tid && x.UserId == me.RequiredUserId, ct) ?? throw ApiException.NotFound();
            t.DeletedAt = DateTimeOffset.UtcNow;
            await db.SaveChangesAsync(ct);
            return Results.NoContent();
        });

        // ---------- external api (token auth) ----------
        var ext = root.MapGroup("/openapi/v1/workspaces/{slug}").WithTags("External API");

        ext.MapGet("/work-items", async (string slug, Guid projectId, HttpRequest req, TwDbContext db, CancellationToken ct) =>
        {
            var auth = await TokenAuth(db, req, slug, ct);
            if (auth is null) return Results.Unauthorized();
            var items = await db.Set<Modules.Work.WorkItem>().Where(i => i.ProjectId == projectId && i.ArchivedAt == null).Take(100)
                .Select(i => new { i.Id, i.Sequence, i.Title, i.StateId, priority = i.Priority.ToString(), i.StartDate, i.DueDate, i.CreatedAt }).ToListAsync(ct);
            return Results.Ok(items);
        });

        ext.MapPost("/work-items", async (string slug, Guid projectId, HttpRequest req, JsonElement body, TwDbContext db, CancellationToken ct) =>
        {
            var auth = await TokenAuth(db, req, slug, ct);
            if (auth is null) return Results.Unauthorized();
            var title = body.TryGetProperty("title", out var tp) ? tp.GetString() : null;
            if (string.IsNullOrWhiteSpace(title)) return Results.BadRequest(new { error = "title is required" });
            var p = await db.Set<Modules.Work.Project>().FirstOrDefaultAsync(x => x.Id == projectId && x.WorkspaceId == auth.Value.wsId, ct);
            if (p is null) return Results.NotFound();
            var stateId = await db.Set<Modules.Work.WorkflowState>().Where(s => s.ProjectId == p.Id).OrderBy(s => s.Position).Select(s => s.Id).FirstOrDefaultAsync(ct);
            var item = new Modules.Work.WorkItem
            {
                ProjectId = p.Id, WorkspaceId = p.WorkspaceId, Sequence = await Modules.Work.ItemSeq.NextAsync(db, p.Id, ct),
                Title = title.Trim(), StateId = stateId, CreatedBy = auth.Value.userId,
            };
            db.Add(item);
            await db.SaveChangesAsync(ct);
            return Results.Created("", new { item.Id, item.Sequence });
        });

        ext.MapGet("/states", async (string slug, Guid projectId, HttpRequest req, TwDbContext db, CancellationToken ct) =>
        {
            var auth = await TokenAuth(db, req, slug, ct);
            if (auth is null) return Results.Unauthorized();
            var rows = await db.Set<Modules.Work.WorkflowState>().Where(s => s.ProjectId == projectId).OrderBy(s => s.Position)
                .Select(s => new { s.Id, s.Name, group = s.Group.ToString(), s.Position }).ToListAsync(ct);
            return Results.Ok(rows);
        });

        ext.MapGet("/labels", async (string slug, Guid projectId, HttpRequest req, TwDbContext db, CancellationToken ct) =>
        {
            var auth = await TokenAuth(db, req, slug, ct);
            if (auth is null) return Results.Unauthorized();
            return Results.Ok(await db.Set<Modules.Work.Label>().Where(l => l.ProjectId == projectId).Select(l => new { l.Id, l.Name, l.Color }).ToListAsync(ct));
        });

        // ---------- admin ----------
        var ad = root.MapGroup("/api/v1/admin").WithTags("Admin").RequireAuthorization();

        ad.MapGet("/overview", async (ICurrentUser me, TwDbContext db, IEmailSender email, CancellationToken ct) =>
        {
            var user = await db.Set<Modules.Identity.User>().FirstAsync(u => u.Id == me.RequiredUserId, ct);
            if (!user.IsSystemAdmin) throw ApiException.Forbidden("Chỉ quản trị viên hệ thống.");
            return Results.Ok(new
            {
                users = await db.Set<Modules.Identity.User>().CountAsync(ct),
                workspaces = await db.Set<Workspace>().CountAsync(ct),
                projects = await db.Set<Modules.Work.Project>().CountAsync(ct),
                items = await db.Set<Modules.Work.WorkItem>().CountAsync(ct),
                smtpConfigured = email is SmtpEmailSender,
            });
        });

        ad.MapGet("/users", async (int? page, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var user = await db.Set<Modules.Identity.User>().FirstAsync(u => u.Id == me.RequiredUserId, ct);
            if (!user.IsSystemAdmin) throw ApiException.Forbidden();
            return Results.Ok(await db.Set<Modules.Identity.User>().OrderByDescending(u => u.CreatedAt).Skip((Math.Max(1, page ?? 1) - 1) * 50).Take(50)
                .Select(u => new { u.Id, u.Email, u.DisplayName, u.IsSystemAdmin, u.IsActive, u.CreatedAt, u.LastLoginAt }).ToListAsync(ct));
        });

        ad.MapPost("/test-email", async (ICurrentUser me, TwDbContext db, IEmailSender email, CancellationToken ct) =>
        {
            var user = await db.Set<Modules.Identity.User>().FirstAsync(u => u.Id == me.RequiredUserId, ct);
            if (!user.IsSystemAdmin) throw ApiException.Forbidden();
            await email.SendAsync(user.Email, "TeamWorkspace — Test email", "<p>Email hoạt động bình thường.</p>", ct);
            return Results.Ok(new { sent = true, provider = email.GetType().Name });
        });
    }

    private static async Task<(Guid wsId, Guid userId)?> TokenAuth(TwDbContext db, HttpRequest req, string slug, CancellationToken ct)
    {
        var header = req.Headers.Authorization.ToString();
        if (!header.StartsWith("Bearer twt_", StringComparison.Ordinal)) return null;
        var token = header["Bearer ".Length..].Trim();
        var hash = Hashes.Sha256(token);
        var t = await db.Set<ApiToken>().FirstOrDefaultAsync(x => x.TokenHash == hash, ct);
        if (t is null || (t.ExpiresAt is not null && t.ExpiresAt < DateTimeOffset.UtcNow)) return null;
        var ws = await db.Set<Workspace>().FirstOrDefaultAsync(w => w.Slug == slug && w.Id == t.WorkspaceId, ct);
        if (ws is null) return null;
        t.LastUsedAt = DateTimeOffset.UtcNow;
        await db.SaveChangesAsync(ct);
        return (ws.Id, t.UserId);
    }
}
