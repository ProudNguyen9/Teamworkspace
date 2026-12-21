using System.Text.Json;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;
using TeamWorkspace.Modules.Workspaces;
using TeamWorkspace.SharedKernel;

namespace TeamWorkspace.Modules.Work;

public sealed record MilestoneRequest(string? Name = null, string? Description = null, DateOnly? DueDate = null, bool ClearDueDate = false);
public sealed record MilestoneDto(Guid Id, string Name, string Description, DateOnly? DueDate, int Position, int TotalItems, int DoneItems, DateTimeOffset CreatedAt);
public sealed record ReleaseRequest(string? Name = null, string? Version = null, string? NotesHtml = null, string? Status = null, DateOnly? ReleaseDate = null);
public sealed record ReleaseDto(Guid Id, string Name, string Version, string Status, DateOnly? ReleaseDate, int TotalItems, int DoneItems, DateTimeOffset CreatedAt);
public sealed record TemplateRequest(string? Name = null, string? Scope = null, Guid? ProjectId = null, string? PayloadJson = null);
public sealed record TemplateDto(Guid Id, Guid? ProjectId, string Scope, string Name, string PayloadJson, DateTimeOffset CreatedAt);
public sealed record RepoConnectionRequest(string? Provider = null, string? RepoUrl = null, string? AccessToken = null);
public sealed record RepoConnectionDto(Guid Id, string Provider, string RepoUrl, bool HasToken, DateTimeOffset? LastSyncAt, int LinkedItems, DateTimeOffset CreatedAt);
public sealed record RepoImportResponse(int Imported, int Skipped);
public sealed record ExternalRefRequest(string Provider, string ExternalKey, string Url, string? Title = null);
public sealed record ExternalRefDto(Guid Id, string Provider, string ExternalKey, string Url, string Title, string Kind, string? Status);
public sealed record IntakeShareRequest(bool? Enabled = null, bool? RequireEmail = null, bool? AllowPriority = null);
public sealed record IntakeShareDto(Guid Id, string Token, bool Enabled, bool RequireEmail, bool AllowPriority);
public sealed record PublicIntakeFormDto(string ProjectName, string ProjectColor, string WorkspaceName, bool RequireEmail, bool AllowPriority);
public sealed record PublicIntakeRequest(string Title, string? DescriptionText = null, string? Email = null, string? Priority = null);

public sealed partial class WorkModule
{
    public void MapPlanningEndpoints(IEndpointRouteBuilder root)
    {
        var g = root.MapGroup("/api/v1/workspaces/{slug}/projects/{pid:guid}").WithTags("Planning").RequireAuthorization();

        // ---------- milestones ----------
        g.MapGet("/milestones", async (string slug, Guid pid, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var (_, p, _, _) = await ProjectAccess.RequireReadAsync(db, slug, pid, me.RequiredUserId, ct);
            var rows = await db.Set<Milestone>().Where(m => m.ProjectId == p.Id).OrderBy(m => m.DueDate == null).ThenBy(m => m.DueDate).ThenBy(m => m.Position).ToListAsync(ct);
            var result = new List<MilestoneDto>();
            foreach (var m in rows) result.Add(await ToMilestoneDto(m, db, ct));
            return TypedResults.Ok(result);
        });

        g.MapPost("/milestones", async (string slug, Guid pid, MilestoneRequest r, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var (_, p, _, _) = await ProjectAccess.RequireWriteAsync(db, slug, pid, me.RequiredUserId, ct);
            new Validation().Required(r.Name, "name", "Tên mốc bàn giao", 120, 2).ThrowIfInvalid();
            var max = await db.Set<Milestone>().Where(m => m.ProjectId == p.Id).MaxAsync(m => (int?)m.Position, ct) ?? 0;
            var m = new Milestone { ProjectId = p.Id, WorkspaceId = p.WorkspaceId, Name = r.Name!.Trim(), Description = r.Description?.Trim() ?? "", DueDate = r.DueDate, Position = max + 1000 };
            db.Add(m);
            await db.SaveChangesAsync(ct);
            return TypedResults.Created("", await ToMilestoneDto(m, db, ct));
        });

        g.MapPatch("/milestones/{mid:guid}", async (string slug, Guid pid, Guid mid, MilestoneRequest r, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var (_, p, _, _) = await ProjectAccess.RequireWriteAsync(db, slug, pid, me.RequiredUserId, ct);
            var m = await db.Set<Milestone>().FirstOrDefaultAsync(x => x.Id == mid && x.ProjectId == p.Id, ct) ?? throw ApiException.NotFound();
            if (r.Name is not null) { new Validation().Required(r.Name, "name", "Tên mốc bàn giao", 120, 2).ThrowIfInvalid(); m.Name = r.Name.Trim(); }
            if (r.Description is not null) m.Description = r.Description;
            if (r.DueDate is not null) m.DueDate = r.DueDate;
            if (r.ClearDueDate) m.DueDate = null;
            await db.SaveChangesAsync(ct);
            return TypedResults.Ok(await ToMilestoneDto(m, db, ct));
        });

        g.MapDelete("/milestones/{mid:guid}", async (string slug, Guid pid, Guid mid, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var (_, p, _, _) = await ProjectAccess.RequireWriteAsync(db, slug, pid, me.RequiredUserId, ct);
            var m = await db.Set<Milestone>().FirstOrDefaultAsync(x => x.Id == mid && x.ProjectId == p.Id, ct) ?? throw ApiException.NotFound();
            foreach (var i in await db.Set<WorkItem>().Where(i => i.MilestoneId == mid).ToListAsync(ct)) i.MilestoneId = null;
            m.DeletedAt = DateTimeOffset.UtcNow;
            await db.SaveChangesAsync(ct);
            return TypedResults.NoContent();
        });

        // ---------- releases ----------
        g.MapGet("/releases", async (string slug, Guid pid, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var (_, p, _, _) = await ProjectAccess.RequireReadAsync(db, slug, pid, me.RequiredUserId, ct);
            var rows = await db.Set<Release>().Where(r => r.ProjectId == p.Id).OrderByDescending(r => r.CreatedAt).ToListAsync(ct);
            var result = new List<ReleaseDto>();
            foreach (var r in rows) result.Add(await ToReleaseDto(r, db, ct));
            return TypedResults.Ok(result);
        });

        g.MapPost("/releases", async (string slug, Guid pid, ReleaseRequest r, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var (_, p, _, _) = await ProjectAccess.RequireWriteAsync(db, slug, pid, me.RequiredUserId, ct);
            var v = new Validation().Required(r.Name, "name", "Tên phiên bản", 120, 1);
            if (r.Status is not null && !Enum.TryParse<ReleaseStatus>(r.Status, true, out _)) v.Add("status", "Trạng thái phải là Planned, Released hoặc Archived.");
            v.ThrowIfInvalid();
            var rel = new Release
            {
                ProjectId = p.Id, WorkspaceId = p.WorkspaceId, Name = r.Name!.Trim(), Version = r.Version?.Trim() ?? "",
                NotesHtml = r.NotesHtml ?? "", ReleaseDate = r.ReleaseDate,
                Status = Enum.TryParse<ReleaseStatus>(r.Status, true, out var st) ? st : ReleaseStatus.Planned,
            };
            db.Add(rel);
            await db.SaveChangesAsync(ct);
            return TypedResults.Created("", await ToReleaseDto(rel, db, ct));
        });

        g.MapPatch("/releases/{rid:guid}", async (string slug, Guid pid, Guid rid, ReleaseRequest r, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var (_, p, _, _) = await ProjectAccess.RequireWriteAsync(db, slug, pid, me.RequiredUserId, ct);
            var rel = await db.Set<Release>().FirstOrDefaultAsync(x => x.Id == rid && x.ProjectId == p.Id, ct) ?? throw ApiException.NotFound();
            if (r.Name is not null) { new Validation().Required(r.Name, "name", "Tên phiên bản", 120, 1).ThrowIfInvalid(); rel.Name = r.Name.Trim(); }
            if (r.Version is not null) rel.Version = r.Version.Trim();
            if (r.NotesHtml is not null) rel.NotesHtml = r.NotesHtml;
            if (r.ReleaseDate is not null) rel.ReleaseDate = r.ReleaseDate;
            if (r.Status is not null && Enum.TryParse<ReleaseStatus>(r.Status, true, out var st)) rel.Status = st;
            await db.SaveChangesAsync(ct);
            return TypedResults.Ok(await ToReleaseDto(rel, db, ct));
        });

        g.MapDelete("/releases/{rid:guid}", async (string slug, Guid pid, Guid rid, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var (_, p, _, _) = await ProjectAccess.RequireWriteAsync(db, slug, pid, me.RequiredUserId, ct);
            var rel = await db.Set<Release>().FirstOrDefaultAsync(x => x.Id == rid && x.ProjectId == p.Id, ct) ?? throw ApiException.NotFound();
            foreach (var i in await db.Set<WorkItem>().Where(i => i.ReleaseId == rid).ToListAsync(ct)) i.ReleaseId = null;
            rel.DeletedAt = DateTimeOffset.UtcNow;
            await db.SaveChangesAsync(ct);
            return TypedResults.NoContent();
        });

        // ---------- templates ----------
        var tg = root.MapGroup("/api/v1/workspaces/{slug}/templates").WithTags("Templates").RequireAuthorization();

        tg.MapGet("/", async (string slug, string? scope, Guid? projectId, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var uid = me.RequiredUserId;
            var (ws, _) = await WsAccess.RequireAsync(db, slug, uid, WsRole.Guest, ct);
            var q = db.Set<WorkTemplate>().Where(t => t.WorkspaceId == ws.Id);
            if (Enum.TryParse<TemplateScope>(scope, true, out var sc)) q = q.Where(t => t.Scope == sc);
            if (projectId is not null) q = q.Where(t => t.ProjectId == projectId || t.ProjectId == null);
            var rows = await q.OrderBy(t => t.Name).ToListAsync(ct);
            return TypedResults.Ok(rows.Select(t => new TemplateDto(t.Id, t.ProjectId, t.Scope.ToString(), t.Name, t.PayloadJson, t.CreatedAt)));
        });

        tg.MapPost("/", async (string slug, TemplateRequest r, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var uid = me.RequiredUserId;
            var (ws, _) = await WsAccess.RequireAsync(db, slug, uid, WsRole.Member, ct);
            var v = new Validation().Required(r.Name, "name", "Tên mẫu", 100, 1);
            if (!Enum.TryParse<TemplateScope>(r.Scope, true, out var scope)) v.Add("scope", "Phạm vi phải là Item, Page hoặc Project.");
            var payload = r.PayloadJson ?? "{}";
            try { JsonDocument.Parse(payload); } catch { v.Add("payloadJson", "Nội dung mẫu không phải JSON."); }
            v.ThrowIfInvalid();
            var t = new WorkTemplate { WorkspaceId = ws.Id, ProjectId = r.ProjectId == Guid.Empty ? null : r.ProjectId, Scope = scope, Name = r.Name!.Trim(), PayloadJson = payload, CreatedBy = uid };
            db.Add(t);
            await db.SaveChangesAsync(ct);
            return TypedResults.Created("", new TemplateDto(t.Id, t.ProjectId, t.Scope.ToString(), t.Name, t.PayloadJson, t.CreatedAt));
        });

        tg.MapPatch("/{tid:guid}", async (string slug, Guid tid, TemplateRequest r, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var uid = me.RequiredUserId;
            var (ws, wsm) = await WsAccess.RequireAsync(db, slug, uid, WsRole.Member, ct);
            var t = await db.Set<WorkTemplate>().FirstOrDefaultAsync(x => x.Id == tid && x.WorkspaceId == ws.Id, ct) ?? throw ApiException.NotFound();
            if (t.CreatedBy != uid && wsm.Role is not (WsRole.Owner or WsRole.Admin)) throw ApiException.Forbidden("Chỉ người tạo mẫu (hoặc admin) mới được sửa.");
            if (r.Name is not null) { new Validation().Required(r.Name, "name", "Tên mẫu", 100, 1).ThrowIfInvalid(); t.Name = r.Name.Trim(); }
            if (r.PayloadJson is not null) { try { JsonDocument.Parse(r.PayloadJson); t.PayloadJson = r.PayloadJson; } catch { throw ApiException.BadRequest("Payload không phải JSON.", "payloadJson"); } }
            await db.SaveChangesAsync(ct);
            return TypedResults.NoContent();
        });

        tg.MapDelete("/{tid:guid}", async (string slug, Guid tid, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var uid = me.RequiredUserId;
            var (ws, wsm) = await WsAccess.RequireAsync(db, slug, uid, WsRole.Member, ct);
            var t = await db.Set<WorkTemplate>().FirstOrDefaultAsync(x => x.Id == tid && x.WorkspaceId == ws.Id, ct) ?? throw ApiException.NotFound();
            if (t.CreatedBy != uid && wsm.Role is not (WsRole.Owner or WsRole.Admin)) throw ApiException.Forbidden("Chỉ người tạo mẫu (hoặc admin) mới được xóa.");
            t.DeletedAt = DateTimeOffset.UtcNow;
            await db.SaveChangesAsync(ct);
            return TypedResults.NoContent();
        });

        // ---------- repo integrations (GitHub/GitLab) ----------
        g.MapGet("/repos", async (string slug, Guid pid, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var (_, p, _, _) = await ProjectAccess.RequireReadAsync(db, slug, pid, me.RequiredUserId, ct);
            var rows = await db.Set<RepoConnection>().Where(r => r.ProjectId == p.Id).ToListAsync(ct);
            var result = new List<RepoConnectionDto>();
            foreach (var r in rows)
            {
                var linked = await db.Set<ItemExternalRef>().CountAsync(x => x.Provider == r.Provider.ToString().ToLowerInvariant()
                    && x.ExternalKey.StartsWith(r.RepoUrl.Replace("https://github.com/", "").Replace("https://gitlab.com/", "") + "#"), ct);
                result.Add(new RepoConnectionDto(r.Id, r.Provider.ToString(), r.RepoUrl, r.AccessToken != null, r.LastSyncAt, linked, r.CreatedAt));
            }
            return TypedResults.Ok(result);
        });

        g.MapPost("/repos", async (string slug, Guid pid, RepoConnectionRequest r, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var (_, p) = await ProjectAccess.RequireAdminAsync(db, slug, pid, me.RequiredUserId, ct);
            var v = new Validation().Url(r.RepoUrl, "repoUrl");
            if (!Enum.TryParse<RepoProvider>(r.Provider, true, out var provider)) v.Add("provider", "Provider phải là GitHub hoặc GitLab.");
            if (r.Provider == "GitHub" && !(r.RepoUrl ?? "").StartsWith("https://github.com/")) v.Add("repoUrl", "URL phải có dạng https://github.com/chủ-sở-hữu/tên-repo.");
            if (r.Provider == "GitLab" && !(r.RepoUrl ?? "").StartsWith("https://gitlab")) v.Add("repoUrl", "URL phải là địa chỉ GitLab hợp lệ.");
            v.ThrowIfInvalid();
            var url = r.RepoUrl!.Trim().TrimEnd('/');
            if (await db.Set<RepoConnection>().AnyAsync(x => x.ProjectId == p.Id && x.RepoUrl == url, ct)) throw ApiException.Conflict("Repository này đã được kết nối.");
            var c = new RepoConnection { ProjectId = p.Id, Provider = provider, RepoUrl = url, AccessToken = string.IsNullOrWhiteSpace(r.AccessToken) ? null : r.AccessToken.Trim() };
            db.Add(c);
            await db.SaveChangesAsync(ct);
            return TypedResults.Created("", c.Id);
        });

        // URL + secret để dán vào GitHub/GitLab (Settings → Webhooks) — chỉ admin project xem được
        g.MapGet("/repos/{rid:guid}/webhook", async (string slug, Guid pid, Guid rid, HttpRequest req, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var (_, p) = await ProjectAccess.RequireAdminAsync(db, slug, pid, me.RequiredUserId, ct);
            var c = await db.Set<RepoConnection>().FirstOrDefaultAsync(x => x.Id == rid && x.ProjectId == p.Id, ct) ?? throw ApiException.NotFound();
            if (string.IsNullOrEmpty(c.WebhookSecret)) { c.WebhookSecret = Hashes.RandomToken(24); await db.SaveChangesAsync(ct); }
            return TypedResults.Ok(new GitWebhookInfoDto($"{req.Scheme}://{req.Host}/api/v1/integrations/git/{c.Id}", c.WebhookSecret));
        });

        g.MapPost("/repos/{rid:guid}/webhook/regenerate", async (string slug, Guid pid, Guid rid, HttpRequest req, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var (_, p) = await ProjectAccess.RequireAdminAsync(db, slug, pid, me.RequiredUserId, ct);
            var c = await db.Set<RepoConnection>().FirstOrDefaultAsync(x => x.Id == rid && x.ProjectId == p.Id, ct) ?? throw ApiException.NotFound();
            c.WebhookSecret = Hashes.RandomToken(24);
            await db.SaveChangesAsync(ct);
            return TypedResults.Ok(new GitWebhookInfoDto($"{req.Scheme}://{req.Host}/api/v1/integrations/git/{c.Id}", c.WebhookSecret));
        });

        g.MapDelete("/repos/{rid:guid}", async (string slug, Guid pid, Guid rid, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var (_, p) = await ProjectAccess.RequireAdminAsync(db, slug, pid, me.RequiredUserId, ct);
            var c = await db.Set<RepoConnection>().FirstOrDefaultAsync(x => x.Id == rid && x.ProjectId == p.Id, ct) ?? throw ApiException.NotFound();
            c.DeletedAt = DateTimeOffset.UtcNow;
            await db.SaveChangesAsync(ct);
            return TypedResults.NoContent();
        });

        // nhập issue từ repo public — GitHub: GET /repos/{owner}/{repo}/issues?state=all&per_page=50 ; GitLab: /projects/:id/issues
        g.MapPost("/repos/{rid:guid}/import", async (string slug, Guid pid, Guid rid, ICurrentUser me, TwDbContext db, IHttpClientFactory http, CancellationToken ct) =>
        {
            var uid = me.RequiredUserId;
            var (_, p, _, _) = await ProjectAccess.RequireWriteAsync(db, slug, pid, uid, ct);
            var c = await db.Set<RepoConnection>().FirstOrDefaultAsync(x => x.Id == rid && x.ProjectId == p.Id, ct) ?? throw ApiException.NotFound();
            var client = http.CreateClient();
            client.DefaultRequestHeaders.UserAgent.ParseAdd("DNTU-TeamWorkspace/1.0");
            if (c.AccessToken is not null)
                client.DefaultRequestHeaders.Authorization = new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", c.AccessToken);
            var imported = 0; var skipped = 0;
            try
            {
                var ownerRepo = c.RepoUrl[(c.RepoUrl.IndexOf("://") + 3)..];
                ownerRepo = ownerRepo[(ownerRepo.IndexOf('/') + 1)..].TrimEnd('/');
                if (c.Provider == RepoProvider.GitHub)
                {
                    var res = await client.GetAsync($"https://api.github.com/repos/{ownerRepo}/issues?state=all&per_page=50", ct);
                    res.EnsureSuccessStatusCode();
                    var issues = JsonDocument.Parse(await res.Content.ReadAsStringAsync(ct)).RootElement;
                    foreach (var issue in issues.EnumerateArray())
                    {
                        if (issue.TryGetProperty("pull_request", out _)) { skipped++; continue; } // bỏ PR
                        var num = issue.GetProperty("number").GetInt32();
                        var key = $"{ownerRepo}#{num}";
                        if (await db.Set<ItemExternalRef>().AnyAsync(x => x.ExternalKey == key, ct)) { skipped++; continue; }
                        var item = await CreateImportedItem(db, p, uid, issue.GetProperty("title").GetString() ?? "Issue", ct);
                        db.Add(new ItemExternalRef { ItemId = item.Id, Provider = "github", ExternalKey = key, Url = issue.GetProperty("html_url").GetString() ?? "", Title = item.Title });
                        imported++;
                    }
                }
                else
                {
                    var res = await client.GetAsync($"https://gitlab.com/api/v4/projects/{Uri.EscapeDataString(ownerRepo)}/issues?per_page=50", ct);
                    res.EnsureSuccessStatusCode();
                    var issues = JsonDocument.Parse(await res.Content.ReadAsStringAsync(ct)).RootElement;
                    foreach (var issue in issues.EnumerateArray())
                    {
                        var iid = issue.GetProperty("iid").GetInt32();
                        var key = $"{ownerRepo}#{iid}";
                        if (await db.Set<ItemExternalRef>().AnyAsync(x => x.ExternalKey == key, ct)) { skipped++; continue; }
                        var item = await CreateImportedItem(db, p, uid, issue.GetProperty("title").GetString() ?? "Issue", ct);
                        db.Add(new ItemExternalRef { ItemId = item.Id, Provider = "gitlab", ExternalKey = key, Url = issue.GetProperty("web_url").GetString() ?? "", Title = item.Title });
                        imported++;
                    }
                }
            }
            catch (HttpRequestException ex)
            {
                throw ApiException.BadRequest($"Không kết nối được {c.Provider}: {ex.Message}. Kiểm tra URL repo hoặc token.");
            }
            c.LastSyncAt = DateTimeOffset.UtcNow;
            await db.SaveChangesAsync(ct);
            return TypedResults.Ok(new RepoImportResponse(imported, skipped));
        });

        // ---------- liên kết thủ công item ↔ issue ngoài ----------
        var ig = root.MapGroup("/api/v1/workspaces/{slug}/projects/{pid:guid}/items/{iid:guid}/external-refs").WithTags("Integrations").RequireAuthorization();

        ig.MapGet("/", async (string slug, Guid pid, Guid iid, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            await ProjectAccess.RequireReadAsync(db, slug, pid, me.RequiredUserId, ct);
            return TypedResults.Ok(await db.Set<ItemExternalRef>().Where(x => x.ItemId == iid)
                .OrderBy(x => x.CreatedAt).Select(x => new ExternalRefDto(x.Id, x.Provider, x.ExternalKey, x.Url, x.Title, x.Kind, x.Status)).ToListAsync(ct));
        });

        ig.MapPost("/", async (string slug, Guid pid, Guid iid, ExternalRefRequest r, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            await ProjectAccess.RequireWriteAsync(db, slug, pid, me.RequiredUserId, ct);
            var v = new Validation().Required(r.ExternalKey, "externalKey", "Mã issue ngoài", 200, 1).Url(r.Url);
            if (r.Provider is not ("github" or "gitlab")) v.Add("provider", "Provider phải là github hoặc gitlab.");
            v.ThrowIfInvalid();
            if (await db.Set<ItemExternalRef>().AnyAsync(x => x.ItemId == iid && x.ExternalKey == r.ExternalKey, ct)) throw ApiException.Conflict("Liên kết đã tồn tại.");
            var x = new ItemExternalRef { ItemId = iid, Provider = r.Provider, ExternalKey = r.ExternalKey.Trim(), Url = r.Url.Trim(), Title = r.Title?.Trim() ?? r.ExternalKey.Trim() };
            db.Add(x);
            await db.SaveChangesAsync(ct);
            return TypedResults.Created("", new ExternalRefDto(x.Id, x.Provider, x.ExternalKey, x.Url, x.Title, x.Kind, x.Status));
        });

        ig.MapDelete("/{rid:guid}", async (string slug, Guid pid, Guid iid, Guid rid, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            await ProjectAccess.RequireWriteAsync(db, slug, pid, me.RequiredUserId, ct);
            var x = await db.Set<ItemExternalRef>().FirstOrDefaultAsync(e => e.Id == rid && e.ItemId == iid, ct) ?? throw ApiException.NotFound();
            db.Remove(x);
            await db.SaveChangesAsync(ct);
            return TypedResults.NoContent();
        });

        // ---------- biểu mẫu intake công khai ----------
        g.MapGet("/intake-share", async (string slug, Guid pid, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var (_, p, _, _) = await ProjectAccess.RequireReadAsync(db, slug, pid, me.RequiredUserId, ct);
            var s = await db.Set<IntakeShare>().FirstOrDefaultAsync(x => x.ProjectId == p.Id, ct);
            return TypedResults.Ok(s is null ? null : new IntakeShareDto(s.Id, s.Token, s.Enabled, s.RequireEmail, s.AllowPriority));
        });

        g.MapPost("/intake-share", async (string slug, Guid pid, IntakeShareRequest r, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var (_, p) = await ProjectAccess.RequireAdminAsync(db, slug, pid, me.RequiredUserId, ct);
            var s = await db.Set<IntakeShare>().FirstOrDefaultAsync(x => x.ProjectId == p.Id, ct);
            if (s is null) db.Add(s = new IntakeShare { ProjectId = p.Id });
            if (r.Enabled is not null) s.Enabled = r.Enabled.Value;
            if (r.RequireEmail is not null) s.RequireEmail = r.RequireEmail.Value;
            if (r.AllowPriority is not null) s.AllowPriority = r.AllowPriority.Value;
            await db.SaveChangesAsync(ct);
            return TypedResults.Ok(new IntakeShareDto(s.Id, s.Token, s.Enabled, s.RequireEmail, s.AllowPriority));
        });

        g.MapPost("/intake-share/regenerate", async (string slug, Guid pid, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var (_, p) = await ProjectAccess.RequireAdminAsync(db, slug, pid, me.RequiredUserId, ct);
            var s = await db.Set<IntakeShare>().FirstOrDefaultAsync(x => x.ProjectId == p.Id, ct);
            if (s is null) db.Add(s = new IntakeShare { ProjectId = p.Id });
            s.Token = Hashes.RandomToken(16);
            await db.SaveChangesAsync(ct);
            return TypedResults.Ok(new IntakeShareDto(s.Id, s.Token, s.Enabled, s.RequireEmail, s.AllowPriority));
        });

    }

    private static async Task<MilestoneDto> ToMilestoneDto(Milestone m, TwDbContext db, CancellationToken ct)
    {
        var items = await db.Set<WorkItem>().Where(i => i.MilestoneId == m.Id && i.ArchivedAt == null && !i.IsDraft).Select(i => i.StateId).ToListAsync(ct);
        var doneIds = await db.Set<WorkflowState>().Where(s => s.ProjectId == m.ProjectId && WorkflowGuard.DoneGroups.Contains(s.Group)).Select(s => s.Id).ToListAsync(ct);
        return new MilestoneDto(m.Id, m.Name, m.Description, m.DueDate, m.Position, items.Count, items.Count(doneIds.Contains), m.CreatedAt);
    }

    private static async Task<ReleaseDto> ToReleaseDto(Release r, TwDbContext db, CancellationToken ct)
    {
        var items = await db.Set<WorkItem>().Where(i => i.ReleaseId == r.Id && i.ArchivedAt == null && !i.IsDraft).Select(i => i.StateId).ToListAsync(ct);
        var doneIds = await db.Set<WorkflowState>().Where(s => s.ProjectId == r.ProjectId && WorkflowGuard.DoneGroups.Contains(s.Group)).Select(s => s.Id).ToListAsync(ct);
        return new ReleaseDto(r.Id, r.Name, r.Version, r.Status.ToString(), r.ReleaseDate, items.Count, items.Count(doneIds.Contains), r.CreatedAt);
    }

    private static async Task<WorkItem> CreateImportedItem(TwDbContext db, Project p, Guid uid, string title, CancellationToken ct)
    {
        var stateId = await db.Set<WorkflowState>().Where(s => s.ProjectId == p.Id && s.IsDefault).Select(s => s.Id).FirstOrDefaultAsync(ct)
            != Guid.Empty
            ? await db.Set<WorkflowState>().Where(s => s.ProjectId == p.Id && s.IsDefault).Select(s => s.Id).FirstAsync(ct)
            : await db.Set<WorkflowState>().Where(s => s.ProjectId == p.Id).OrderBy(s => s.Position).Select(s => s.Id).FirstAsync(ct);
        // tính cả các item đã Add nhưng chưa Save để tránh trùng (ProjectId, Sequence) khi import nhiều issue
        var pending = db.ChangeTracker.Entries<WorkItem>().Count(e => e.State == EntityState.Added && e.Entity.ProjectId == p.Id);
        var item = new WorkItem
        {
            ProjectId = p.Id, WorkspaceId = p.WorkspaceId, Sequence = await ItemSeq.NextAsync(db, p.Id, ct) + pending,
            Title = title.Length > 255 ? title[..255] : title, StateId = stateId, CreatedBy = uid,
            SortOrder = (await db.Set<WorkItem>().Where(i => i.ProjectId == p.Id && i.StateId == stateId).MinAsync(i => (double?)i.SortOrder, ct) ?? 65535) - 1024,
        };
        db.Add(item);
        ActivityLog.Add(db, item.Id, uid, "imported");
        return item;
    }
}
