using System.Net.Http.Json;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Threading.Channels;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using TeamWorkspace.Modules.Workspaces;
using TeamWorkspace.SharedKernel;

namespace TeamWorkspace.Modules.Platform;

public sealed record FileUploadResponse(Guid Id, string FileName, string ContentType, long Size);
public sealed record AttachmentResponse(Guid Id, Guid AssetId, string FileName, string ContentType, long Size, DateTimeOffset CreatedAt);
public sealed record ImportResultResponse(int Created, List<string> Errors, int Skipped);
public sealed record WebhookResponse(Guid Id, string Url, bool IsActive, bool OnItemCreated, bool OnItemUpdated, bool OnItemDeleted, bool OnComment, DateTimeOffset CreatedAt);
public sealed record WebhookCreatedResponse(Guid Id, string Url, string Secret);
public sealed record WebhookSecretResponse(string Secret);
public sealed record WebhookToggleResponse(bool IsActive);
public sealed record WebhookDeliveryResponse(Guid Id, string EventType, int? StatusCode, bool Success, string? Error, DateTimeOffset CreatedAt);
public sealed record ApiTokenResponse(Guid Id, string Name, string Prefix, List<string> Scopes, DateTimeOffset? ExpiresAt, DateTimeOffset? LastUsedAt, DateTimeOffset CreatedAt);
public sealed record ApiTokenCreatedResponse(Guid Id, string Name, string Token, string Warning);
public sealed record ExternalWorkItemResponse(Guid Id, int Sequence, string Title, Guid StateId, string Priority, DateOnly? StartDate, DateOnly? DueDate, DateTimeOffset CreatedAt);
public sealed record ExternalCreatedResponse(Guid Id, int Sequence);
public sealed record ExternalStateResponse(Guid Id, string Name, string Group, double Position);
public sealed record ExternalLabelResponse(Guid Id, string Name, string Color);
public sealed record AdminOverviewResponse(int TotalUsers, int ActiveUsers, int TotalWorkspaces, int TotalProjects, int TotalItems, int EmailsSent, bool SmtpConfigured);
public sealed record AdminUserResponse(Guid Id, string Email, string DisplayName, bool IsSystemAdmin, bool IsActive, DateTimeOffset CreatedAt, DateTimeOffset? LastLoginAt);
public sealed record UserActiveStateResponse(Guid Id, bool IsActive);
public sealed record TestEmailResponse(bool Sent, string Provider);
public sealed record WebhookRequest(string Url, bool? OnItemCreated = null, bool? OnItemUpdated = null, bool? OnItemDeleted = null, bool? OnComment = null);
public sealed record ImportCsvRequest(string Csv);
public sealed record TokenCreateRequest(string Name, int? ExpiresInDays = null, List<string>? Scopes = null);

/// <summary>Một lần phát sự kiện webhook tới mọi endpoint của workspace — xử lý ở worker nền, không chặn request.</summary>
public sealed record WebhookDispatchJob(Guid WorkspaceId, string EventType, string Body);

/// <summary>Hàng đợi in-memory cho webhook delivery. Endpoint chết/chậm không được làm chậm request lưu dữ liệu.</summary>
public sealed class WebhookQueue
{
    private readonly Channel<WebhookDispatchJob> _channel = Channel.CreateUnbounded<WebhookDispatchJob>(
        new UnboundedChannelOptions { SingleReader = true });

    public void Enqueue(WebhookDispatchJob job) => _channel.Writer.TryWrite(job);
    public IAsyncEnumerable<WebhookDispatchJob> ReadAllAsync(CancellationToken ct) => _channel.Reader.ReadAllAsync(ct);
}

/// <summary>Worker nền giao webhook: query hook theo workspace, POST tuần tự (timeout 10s/cái), ghi delivery.</summary>
public sealed class WebhookWorker(IServiceProvider sp, WebhookQueue queue, ILogger<WebhookWorker> log) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        await foreach (var job in queue.ReadAllAsync(stoppingToken))
        {
            try { await DeliverAsync(job, stoppingToken); }
            catch (Exception ex) when (ex is not OperationCanceledException)
            { log.LogError(ex, "Webhook delivery thất bại cho {EventType} workspace {WorkspaceId}", job.EventType, job.WorkspaceId); }
        }
    }

    private async Task DeliverAsync(WebhookDispatchJob job, CancellationToken ct)
    {
        await using var scope = sp.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<TwDbContext>();
        var http = scope.ServiceProvider.GetRequiredService<IHttpClientFactory>();
        var hooks = await db.Set<Webhook>().Where(w => w.WorkspaceId == job.WorkspaceId && w.IsActive).ToListAsync(ct);
        hooks = job.EventType switch
        {
            "item.created" => hooks.Where(h => h.OnItemCreated).ToList(),
            "item.updated" => hooks.Where(h => h.OnItemUpdated).ToList(),
            "item.deleted" => hooks.Where(h => h.OnItemDeleted).ToList(),
            "comment.created" => hooks.Where(h => h.OnComment).ToList(),
            _ => hooks,
        };
        if (hooks.Count == 0) return;
        var client = http.CreateClient();
        client.Timeout = TimeSpan.FromSeconds(10);
        foreach (var hook in hooks)
            db.Add(await WebhookDispatcher.SendAsync(client, hook, job.EventType, job.Body, ct));
        await db.SaveChangesAsync(ct);
    }
}

public sealed class WebhookDispatcher(WebhookQueue queue)
{
    /// <summary>Xếp sự kiện vào hàng đợi nền — trả về ngay, request không phải chờ endpoint bên ngoài.</summary>
    public Task DispatchAsync(Guid workspaceId, string eventType, object payload, CancellationToken ct)
    {
        var body = JsonSerializer.Serialize(new { type = eventType, timestamp = DateTimeOffset.UtcNow, data = payload });
        queue.Enqueue(new WebhookDispatchJob(workspaceId, eventType, body));
        return Task.CompletedTask;
    }

    /// <summary>Gửi một delivery tới endpoint của webhook, ký HMAC theo secret. Trả về bản ghi delivery (chưa save).
    /// Không mutate client — caller cấu hình timeout một lần khi tạo.</summary>
    public static async Task<WebhookDelivery> SendAsync(HttpClient client, Webhook hook, string eventType, string body, CancellationToken ct)
    {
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
            if (!delivery.Success) delivery.Error = $"HTTP {(int)res.StatusCode} {res.ReasonPhrase}";
        }
        catch (Exception ex) { delivery.Error = ex.Message[..Math.Min(300, ex.Message.Length)]; }
        return delivery;
    }
}

public sealed class PlatformModule : IModule
{
    public string Name => "Platform";

    public void ConfigureServices(IServiceCollection services, IConfiguration config)
    {
        services.AddHttpClient();
        services.AddSingleton<WebhookQueue>();
        services.AddHostedService<WebhookWorker>();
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
        ws.MapPost("/files", async (string slug, IFormFile file, ICurrentUser me, TwDbContext db, IWebHostEnvironment env, CancellationToken ct) =>
        {
            var uid = me.RequiredUserId;
            var (w, _) = await WsAccess.RequireAsync(db, slug, uid, WsRole.Guest, ct);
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
            return TypedResults.Created("", new FileUploadResponse(asset.Id, asset.FileName, asset.ContentType, asset.Size));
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
        ws.MapPost("/projects/{pid:guid}/items/{iid:guid}/attachments", async (string slug, Guid pid, Guid iid, IFormFile file, ICurrentUser me, TwDbContext db, IWebHostEnvironment env, CancellationToken ct) =>
        {
            var uid = me.RequiredUserId;
            var (_, p, _, _) = await Modules.Work.ProjectAccess.RequireWriteAsync(db, slug, pid, uid, ct);
            if (!await db.Set<Modules.Work.WorkItem>().AnyAsync(i => i.Id == iid && i.ProjectId == pid, ct)) throw ApiException.NotFound();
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
            return TypedResults.Created("", new FileUploadResponse(asset.Id, asset.FileName, asset.ContentType, asset.Size));
        }).DisableAntiforgery();

        ws.MapGet("/projects/{pid:guid}/items/{iid:guid}/attachments", async (string slug, Guid pid, Guid iid, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            await Modules.Work.ProjectAccess.RequireReadAsync(db, slug, pid, me.RequiredUserId, ct);
            var rows = await (from a in db.Set<ItemAttachment>().Where(x => x.ItemId == iid)
                              join f in db.Set<FileAsset>() on a.AssetId equals f.Id
                              select new AttachmentResponse(a.Id, f.Id, f.FileName, f.ContentType, f.Size, a.CreatedAt)).ToListAsync(ct);
            return TypedResults.Ok(rows);
        });

        ws.MapDelete("/attachments/{aid:guid}", async (string slug, Guid aid, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            await WsAccess.RequireAsync(db, slug, me.RequiredUserId, WsRole.Member, ct);
            var a = await db.Set<ItemAttachment>().FirstOrDefaultAsync(x => x.Id == aid, ct) ?? throw ApiException.NotFound();
            a.DeletedAt = DateTimeOffset.UtcNow;
            await db.SaveChangesAsync(ct);
            return TypedResults.NoContent();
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
            return TypedResults.File(Encoding.UTF8.GetPreamble().Concat(Encoding.UTF8.GetBytes(sb.ToString())).ToArray(), "text/csv", $"{p.Key}-export.csv");
        });

        // ---------- export toàn workspace (CSV tổng hợp các project user đọc được) ----------
        ws.MapGet("/export", async (string slug, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var uid = me.RequiredUserId;
            var (w, wsm) = await WsAccess.RequireAsync(db, slug, uid, WsRole.Guest, ct);
            var readable = await Modules.Work.ProjectAccess.ReadableProjectIdsAsync(db, w.Id, uid, wsm.Role, ct);
            var projects = await db.Set<Modules.Work.Project>().Where(p => readable.Contains(p.Id)).ToDictionaryAsync(p => p.Id, p => new { p.Key, p.Name }, ct);
            var states = await db.Set<Modules.Work.WorkflowState>().Where(s => readable.Contains(s.ProjectId)).ToDictionaryAsync(s => s.Id, s => s.Name, ct);
            var items = await db.Set<Modules.Work.WorkItem>().Where(i => readable.Contains(i.ProjectId) && i.ArchivedAt == null)
                .OrderBy(i => i.ProjectId).ThenBy(i => i.Sequence).ToListAsync(ct);
            static string Esc(string s) => "\"" + s.Replace("\"", "\"\"") + "\"";
            var sb = new StringBuilder("project_key,project_name,item_key,title,state,priority,start_date,due_date,created_at\n");
            foreach (var i in items)
            {
                var pj = projects.GetValueOrDefault(i.ProjectId);
                sb.AppendLine(string.Join(',', new[]
                {
                    pj?.Key ?? "", Esc(pj?.Name ?? ""), (pj?.Key ?? "") + "-" + i.Sequence, Esc(i.Title),
                    Esc(states.GetValueOrDefault(i.StateId, "")), i.Priority.ToString(),
                    i.StartDate?.ToString() ?? "", i.DueDate?.ToString() ?? "", i.CreatedAt.ToString("yyyy-MM-dd"),
                }));
            }
            return TypedResults.File(Encoding.UTF8.GetPreamble().Concat(Encoding.UTF8.GetBytes(sb.ToString())).ToArray(), "text/csv", w.Slug + "-workspace-export.csv");
        });

        // ---------- import CSV ----------
        // format tương thích export: title bắt buộc; state khớp theo tên (không khớp thì dùng state đầu); priority theo tên enum
        ws.MapPost("/projects/{pid:guid}/import", async (string slug, Guid pid, ImportCsvRequest r, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var uid = me.RequiredUserId;
            var (_, p, _, _) = await Modules.Work.ProjectAccess.RequireWriteAsync(db, slug, pid, uid, ct);
            if (string.IsNullOrWhiteSpace(r.Csv)) throw ApiException.BadRequest("Nội dung CSV trống.");
            if (r.Csv.Length > 2_000_000) throw ApiException.BadRequest("File quá lớn (tối đa 2MB).");
            var states = await db.Set<Modules.Work.WorkflowState>().Where(s => s.ProjectId == pid).OrderBy(s => s.Position).ToListAsync(ct);
            var defaultState = states.FirstOrDefault() ?? throw ApiException.BadRequest("Project chưa có trạng thái nào.");
            var rows = ParseCsv(r.Csv);
            var created = 0; var errors = new List<string>();
            var seq = await db.Set<Modules.Work.WorkItem>().Where(i => i.ProjectId == pid).MaxAsync(i => (int?)i.Sequence, ct) ?? 0;
            var lineNo = 0;
            foreach (var cols in rows)
            {
                lineNo++;
                var title = cols.Count > 0 ? cols[0].Trim() : "";
                // bỏ qua dòng header nếu cột đầu là "title" hoặc "key"
                if (lineNo == 1 && (title.Equals("title", StringComparison.OrdinalIgnoreCase) || title.Equals("key", StringComparison.OrdinalIgnoreCase))) continue;
                if (string.IsNullOrEmpty(title)) { if (cols.Any(c => !string.IsNullOrWhiteSpace(c))) errors.Add($"Dòng {lineNo}: thiếu tiêu đề."); continue; }
                if (title.Length > 500) title = title[..500];
                var stateName = cols.Count > 1 ? cols[1].Trim() : "";
                var priorityName = cols.Count > 2 ? cols[2].Trim() : "";
                var state = states.FirstOrDefault(s => s.Name.Equals(stateName, StringComparison.OrdinalIgnoreCase)) ?? defaultState;
                var pri = Enum.TryParse<Modules.Work.Priority>(priorityName, true, out var pp) ? pp : Modules.Work.Priority.None;
                DateOnly? startD = cols.Count > 3 && DateOnly.TryParse(cols[3].Trim(), out var sd) ? sd : null;
                DateOnly? dueD = cols.Count > 4 && DateOnly.TryParse(cols[4].Trim(), out var dd) ? dd : null;
                var item = new Modules.Work.WorkItem
                {
                    ProjectId = pid, WorkspaceId = p.WorkspaceId, Sequence = ++seq, Title = title,
                    StateId = state.Id, Priority = pri, StartDate = startD, DueDate = dueD, CreatedBy = uid,
                };
                db.Add(item);
                created++;
            }
            if (created > 0) await db.SaveChangesAsync(ct);
            return TypedResults.Ok(new ImportResultResponse(created, errors.Take(20).ToList(), errors.Count));
        });

        // ---------- webhooks ----------
        ws.MapGet("/webhooks", async (string slug, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var (w, _) = await WsAccess.RequireAsync(db, slug, me.RequiredUserId, WsRole.Admin, ct);
            return TypedResults.Ok(await db.Set<Webhook>().Where(x => x.WorkspaceId == w.Id).Select(x => new WebhookResponse(
                x.Id, x.Url, x.IsActive, x.OnItemCreated, x.OnItemUpdated, x.OnItemDeleted, x.OnComment, x.CreatedAt)).ToListAsync(ct));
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
            return TypedResults.Created("", new WebhookCreatedResponse(hook.Id, hook.Url, hook.Secret));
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
            return TypedResults.NoContent();
        });

        ws.MapPost("/webhooks/{wid:guid}/regenerate-secret", async (string slug, Guid wid, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var (w, _) = await WsAccess.RequireAsync(db, slug, me.RequiredUserId, WsRole.Admin, ct);
            var hook = await db.Set<Webhook>().FirstOrDefaultAsync(x => x.Id == wid && x.WorkspaceId == w.Id, ct) ?? throw ApiException.NotFound();
            hook.Secret = Hashes.RandomToken(24);
            await db.SaveChangesAsync(ct);
            return TypedResults.Ok(new WebhookSecretResponse(hook.Secret));
        });

        ws.MapPost("/webhooks/{wid:guid}/toggle", async (string slug, Guid wid, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var (w, _) = await WsAccess.RequireAsync(db, slug, me.RequiredUserId, WsRole.Admin, ct);
            var hook = await db.Set<Webhook>().FirstOrDefaultAsync(x => x.Id == wid && x.WorkspaceId == w.Id, ct) ?? throw ApiException.NotFound();
            hook.IsActive = !hook.IsActive;
            await db.SaveChangesAsync(ct);
            return TypedResults.Ok(new WebhookToggleResponse(hook.IsActive));
        });

        ws.MapDelete("/webhooks/{wid:guid}", async (string slug, Guid wid, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var (w, _) = await WsAccess.RequireAsync(db, slug, me.RequiredUserId, WsRole.Admin, ct);
            var hook = await db.Set<Webhook>().FirstOrDefaultAsync(x => x.Id == wid && x.WorkspaceId == w.Id, ct) ?? throw ApiException.NotFound();
            hook.DeletedAt = DateTimeOffset.UtcNow;
            await db.SaveChangesAsync(ct);
            return TypedResults.NoContent();
        });

        ws.MapGet("/webhooks/{wid:guid}/deliveries", async (string slug, Guid wid, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            await WsAccess.RequireAsync(db, slug, me.RequiredUserId, WsRole.Admin, ct);
            return TypedResults.Ok(await db.Set<WebhookDelivery>().Where(d => d.WebhookId == wid).OrderByDescending(d => d.CreatedAt).Take(50)
                .Select(d => new WebhookDeliveryResponse(d.Id, d.EventType, d.StatusCode, d.Success, d.Error, d.CreatedAt)).ToListAsync(ct));
        });

        // gửi lại một delivery đã thất bại — tạo bản ghi delivery mới để giữ lịch sử đầy đủ
        ws.MapPost("/webhooks/{wid:guid}/deliveries/{did:guid}/retry", async (string slug, Guid wid, Guid did, ICurrentUser me, TwDbContext db, IHttpClientFactory http, CancellationToken ct) =>
        {
            var (w, _) = await WsAccess.RequireAsync(db, slug, me.RequiredUserId, WsRole.Admin, ct);
            var hook = await db.Set<Webhook>().FirstOrDefaultAsync(x => x.Id == wid && x.WorkspaceId == w.Id, ct) ?? throw ApiException.NotFound();
            var original = await db.Set<WebhookDelivery>().FirstOrDefaultAsync(d => d.Id == did && d.WebhookId == wid, ct) ?? throw ApiException.NotFound();
            var client = http.CreateClient();
            client.Timeout = TimeSpan.FromSeconds(10);
            var delivery = await WebhookDispatcher.SendAsync(client, hook, original.EventType, original.PayloadJson, ct);
            db.Add(delivery);
            await db.SaveChangesAsync(ct);
            return TypedResults.Ok(new WebhookDeliveryResponse(delivery.Id, delivery.EventType, delivery.StatusCode, delivery.Success, delivery.Error, delivery.CreatedAt));
        });

        // ---------- api tokens ----------
        ws.MapGet("/api-tokens", async (string slug, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var (w, _) = await WsAccess.RequireAsync(db, slug, me.RequiredUserId, WsRole.Guest, ct);
            var rows = await db.Set<ApiToken>().Where(t => t.WorkspaceId == w.Id && t.UserId == me.RequiredUserId).ToListAsync(ct);
            return TypedResults.Ok(rows.Select(t => new ApiTokenResponse(t.Id, t.Name, t.Prefix, t.Scopes.Split(',', StringSplitOptions.RemoveEmptyEntries).ToList(), t.ExpiresAt, t.LastUsedAt, t.CreatedAt)).ToList());
        });

        ws.MapPost("/api-tokens", async (string slug, TokenCreateRequest r, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var uid = me.RequiredUserId;
            var (w, _) = await WsAccess.RequireAsync(db, slug, uid, WsRole.Guest, ct);
            new Validation().Required(r.Name, "name", "Tên token", 80, 2).ThrowIfInvalid();
            var scopes = (r.Scopes is { Count: > 0 } ? r.Scopes : ["read", "write"]).Select(s => s.Trim().ToLowerInvariant()).Where(s => s is "read" or "write").Distinct().ToList();
            if (!scopes.Any()) throw ApiException.BadRequest("Token phải có ít nhất quyền read hoặc write.");
            var token = "twt_" + Hashes.RandomToken(32);
            var t = new ApiToken
            {
                WorkspaceId = w.Id, UserId = uid, Name = r.Name.Trim(), TokenHash = Hashes.Sha256(token),
                Prefix = token[..10], Scopes = string.Join(',', scopes),
                ExpiresAt = r.ExpiresInDays is not null ? DateTimeOffset.UtcNow.AddDays(r.ExpiresInDays.Value) : null,
            };
            db.Add(t);
            await db.SaveChangesAsync(ct);
            return TypedResults.Created("", new ApiTokenCreatedResponse(t.Id, t.Name, token, "Token chỉ hiển thị một lần, hãy lưu lại."));
        });

        ws.MapDelete("/api-tokens/{tid:guid}", async (string slug, Guid tid, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var t = await db.Set<ApiToken>().FirstOrDefaultAsync(x => x.Id == tid && x.UserId == me.RequiredUserId, ct) ?? throw ApiException.NotFound();
            t.DeletedAt = DateTimeOffset.UtcNow;
            await db.SaveChangesAsync(ct);
            return TypedResults.NoContent();
        });

        // ---------- external api (token auth) ----------
        var ext = root.MapGroup("/openapi/v1/workspaces/{slug}").WithTags("External API");

        ext.MapGet("/work-items", async (string slug, Guid projectId, HttpRequest req, TwDbContext db, CancellationToken ct) =>
        {
            var auth = await TokenAuth(db, req, slug, ct);
            if (auth is null) throw ApiException.Unauthorized();
            var items = await db.Set<Modules.Work.WorkItem>().Where(i => i.ProjectId == projectId && i.ArchivedAt == null).Take(100)
                .Select(i => new ExternalWorkItemResponse(i.Id, i.Sequence, i.Title, i.StateId, i.Priority.ToString(), i.StartDate, i.DueDate, i.CreatedAt)).ToListAsync(ct);
            return TypedResults.Ok(items);
        });

        ext.MapPost("/work-items", async (string slug, Guid projectId, HttpRequest req, JsonElement body, TwDbContext db, CancellationToken ct) =>
        {
            var auth = await TokenAuth(db, req, slug, ct, "write");
            if (auth is null) throw ApiException.Unauthorized();
            var title = body.TryGetProperty("title", out var tp) ? tp.GetString() : null;
            if (string.IsNullOrWhiteSpace(title)) throw ApiException.BadRequest("title is required");
            var p = await db.Set<Modules.Work.Project>().FirstOrDefaultAsync(x => x.Id == projectId && x.WorkspaceId == auth.Value.wsId, ct);
            if (p is null) throw ApiException.NotFound();
            var stateId = await db.Set<Modules.Work.WorkflowState>().Where(s => s.ProjectId == p.Id).OrderBy(s => s.Position).Select(s => s.Id).FirstOrDefaultAsync(ct);
            var item = new Modules.Work.WorkItem
            {
                ProjectId = p.Id, WorkspaceId = p.WorkspaceId, Sequence = await Modules.Work.ItemSeq.NextAsync(db, p.Id, ct),
                Title = title.Trim(), StateId = stateId, CreatedBy = auth.Value.userId,
            };
            db.Add(item);
            await db.SaveChangesAsync(ct);
            return TypedResults.Created("", new ExternalCreatedResponse(item.Id, item.Sequence));
        });

        ext.MapGet("/states", async (string slug, Guid projectId, HttpRequest req, TwDbContext db, CancellationToken ct) =>
        {
            var auth = await TokenAuth(db, req, slug, ct);
            if (auth is null) throw ApiException.Unauthorized();
            var rows = await db.Set<Modules.Work.WorkflowState>().Where(s => s.ProjectId == projectId).OrderBy(s => s.Position)
                .Select(s => new ExternalStateResponse(s.Id, s.Name, s.Group.ToString(), s.Position)).ToListAsync(ct);
            return TypedResults.Ok(rows);
        });

        ext.MapGet("/labels", async (string slug, Guid projectId, HttpRequest req, TwDbContext db, CancellationToken ct) =>
        {
            var auth = await TokenAuth(db, req, slug, ct);
            if (auth is null) throw ApiException.Unauthorized();
            return TypedResults.Ok(await db.Set<Modules.Work.Label>().Where(l => l.ProjectId == projectId).Select(l => new ExternalLabelResponse(l.Id, l.Name, l.Color)).ToListAsync(ct));
        });

        // ---------- admin ----------
        var ad = root.MapGroup("/api/v1/admin").WithTags("Admin").RequireAuthorization();

        ad.MapGet("/overview", async (ICurrentUser me, TwDbContext db, IEmailSender email, CancellationToken ct) =>
        {
            var user = await db.Set<Modules.Identity.User>().FirstAsync(u => u.Id == me.RequiredUserId, ct);
            if (!user.IsSystemAdmin) throw ApiException.Forbidden("Chỉ quản trị viên hệ thống.");
            var totalUsers = await db.Set<Modules.Identity.User>().CountAsync(ct);
            return TypedResults.Ok(new AdminOverviewResponse(
                totalUsers,
                await db.Set<Modules.Identity.User>().CountAsync(u => u.IsActive, ct),
                await db.Set<Workspace>().CountAsync(ct),
                await db.Set<Modules.Work.Project>().CountAsync(ct),
                await db.Set<Modules.Work.WorkItem>().CountAsync(ct),
                0,
                email is SmtpEmailSender));
        });

        ad.MapPost("/users/{id:guid}/toggle-active", async (Guid id, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var admin = await db.Set<Modules.Identity.User>().FirstAsync(u => u.Id == me.RequiredUserId, ct);
            if (!admin.IsSystemAdmin) throw ApiException.Forbidden();
            var user = await db.Set<Modules.Identity.User>().FirstOrDefaultAsync(u => u.Id == id, ct) ?? throw ApiException.NotFound();
            if (user.Id == admin.Id && user.IsActive) throw ApiException.BadRequest("Không thể tự khóa tài khoản của chính bạn.");
            if (user.IsActive && user.IsSystemAdmin && await db.Set<Modules.Identity.User>().CountAsync(u => u.IsSystemAdmin && u.IsActive, ct) <= 1)
                throw ApiException.BadRequest("Không thể khóa quản trị viên cuối cùng.");
            user.IsActive = !user.IsActive;
            if (!user.IsActive)
            {
                foreach (var s in await db.Set<Modules.Identity.AuthSession>().Where(x => x.UserId == user.Id && x.RevokedAt == null).ToListAsync(ct))
                    s.RevokedAt = DateTimeOffset.UtcNow;
            }
            await db.SaveChangesAsync(ct);
            return TypedResults.Ok(new UserActiveStateResponse(user.Id, user.IsActive));
        });

        ad.MapGet("/users", async (int? page, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var user = await db.Set<Modules.Identity.User>().FirstAsync(u => u.Id == me.RequiredUserId, ct);
            if (!user.IsSystemAdmin) throw ApiException.Forbidden();
            return TypedResults.Ok(await db.Set<Modules.Identity.User>().OrderByDescending(u => u.CreatedAt).Skip((Math.Max(1, page ?? 1) - 1) * 50).Take(50)
                .Select(u => new AdminUserResponse(u.Id, u.Email, u.DisplayName, u.IsSystemAdmin, u.IsActive, u.CreatedAt, u.LastLoginAt)).ToListAsync(ct));
        });

        ad.MapPost("/test-email", async (ICurrentUser me, TwDbContext db, IEmailSender email, CancellationToken ct) =>
        {
            var user = await db.Set<Modules.Identity.User>().FirstAsync(u => u.Id == me.RequiredUserId, ct);
            if (!user.IsSystemAdmin) throw ApiException.Forbidden();
            await email.SendAsync(user.Email, "TeamWorkspace — Test email", "<p>Email hoạt động bình thường.</p>", ct);
            return TypedResults.Ok(new TestEmailResponse(true, email.GetType().Name));
        });
    }

    private static async Task<(Guid wsId, Guid userId)?> TokenAuth(TwDbContext db, HttpRequest req, string slug, CancellationToken ct, string requiredScope = "read")
    {
        var header = req.Headers.Authorization.ToString();
        if (!header.StartsWith("Bearer twt_", StringComparison.Ordinal)) return null;
        var token = header["Bearer ".Length..].Trim();
        var hash = Hashes.Sha256(token);
        var t = await db.Set<ApiToken>().FirstOrDefaultAsync(x => x.TokenHash == hash, ct);
        if (t is null || (t.ExpiresAt is not null && t.ExpiresAt < DateTimeOffset.UtcNow)) return null;
        var ws = await db.Set<Workspace>().FirstOrDefaultAsync(w => w.Slug == slug && w.Id == t.WorkspaceId, ct);
        if (ws is null) return null;
        // token cũ (trước khi có scopes) được coi như full quyền để không phá tương thích
        var scopes = string.IsNullOrEmpty(t.Scopes) ? "read,write" : t.Scopes;
        if (!scopes.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries).Contains(requiredScope))
            throw ApiException.Forbidden($"Token không có quyền {requiredScope}.");
        t.LastUsedAt = DateTimeOffset.UtcNow;
        await db.SaveChangesAsync(ct);
        return (ws.Id, t.UserId);
    }

    /// <summary>Parse CSV đơn giản hỗ trợ quote escape ("") và xuống dòng trong ô.</summary>
    private static List<List<string>> ParseCsv(string csv)
    {
        var rows = new List<List<string>>();
        var row = new List<string>();
        var cell = new StringBuilder();
        var inQuotes = false;
        for (var i = 0; i < csv.Length; i++)
        {
            var ch = csv[i];
            if (inQuotes)
            {
                if (ch == '"')
                {
                    if (i + 1 < csv.Length && csv[i + 1] == '"') { cell.Append('"'); i++; }
                    else inQuotes = false;
                }
                else cell.Append(ch);
            }
            else if (ch == '"') inQuotes = true;
            else if (ch == ',') { row.Add(cell.ToString()); cell.Clear(); }
            else if (ch is '\n' or '\r')
            {
                if (ch == '\r' && i + 1 < csv.Length && csv[i + 1] == '\n') i++;
                row.Add(cell.ToString()); cell.Clear();
                if (row.Any(c => c.Length > 0)) rows.Add(row);
                row = new List<string>();
            }
            else cell.Append(ch);
        }
        row.Add(cell.ToString());
        if (row.Any(c => c.Trim().Length > 0)) rows.Add(row);
        return rows;
    }
}
