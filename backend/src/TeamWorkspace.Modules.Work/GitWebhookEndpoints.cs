using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;
using TeamWorkspace.Modules.Workspaces;
using TeamWorkspace.SharedKernel;

namespace TeamWorkspace.Modules.Work;

public sealed record GitWebhookInfoDto(string Url, string Secret);

/// <summary>Sự kiện git đã chuẩn hoá từ payload GitHub/GitLab.</summary>
public sealed record GitEvent(string Repo, string Kind, string? Number, string? Sha, string Title, string Url, string? Status, string Text);

public static class GitWebhook
{
    /// <summary>GitHub ký HMAC-SHA256 toàn bộ body: header X-Hub-Signature-256 = sha256=hex.</summary>
    public static bool VerifyGitHub(string secret, byte[] body, string? header)
    {
        if (string.IsNullOrEmpty(secret) || header is null || !header.StartsWith("sha256=", StringComparison.OrdinalIgnoreCase)) return false;
        var expected = HMACSHA256.HashData(Encoding.UTF8.GetBytes(secret), body);
        try { return CryptographicOperations.FixedTimeEquals(expected, Convert.FromHexString(header[7..])); }
        catch (FormatException) { return false; }
    }

    /// <summary>GitLab gửi nguyên secret trong header X-Gitlab-Token.</summary>
    public static bool VerifyGitLab(string secret, string? header)
        => !string.IsNullOrEmpty(secret) && header is not null
           && CryptographicOperations.FixedTimeEquals(Encoding.UTF8.GetBytes(secret), Encoding.UTF8.GetBytes(header));

    /// <summary>Tìm mã công việc dạng KEY-12 (không phân biệt hoa/thường) trong văn bản.</summary>
    public static IReadOnlyList<int> FindSequences(string key, string? text)
    {
        if (string.IsNullOrEmpty(text) || string.IsNullOrEmpty(key)) return [];
        var rx = new Regex($@"(?<![A-Za-z0-9]){Regex.Escape(key)}-(\d{{1,9}})(?!\d)", RegexOptions.IgnoreCase | RegexOptions.CultureInvariant, TimeSpan.FromMilliseconds(200));
        return rx.Matches(text).Select(m => int.Parse(m.Groups[1].Value)).Distinct().ToList();
    }

    static string S(JsonElement e, params string[] path)
    {
        foreach (var p in path)
        {
            if (e.ValueKind != JsonValueKind.Object || !e.TryGetProperty(p, out e)) return "";
        }
        return e.ValueKind == JsonValueKind.String ? e.GetString() ?? "" : e.ValueKind is JsonValueKind.Number or JsonValueKind.True or JsonValueKind.False ? e.ToString() : "";
    }

    /// <summary>Đọc payload → danh sách sự kiện; sự kiện không liên quan trả về rỗng.</summary>
    public static List<GitEvent> Parse(RepoProvider provider, string eventName, JsonElement root)
    {
        var list = new List<GitEvent>();
        if (provider == RepoProvider.GitHub)
        {
            var repo = S(root, "repository", "full_name");
            if (eventName == "pull_request" && root.TryGetProperty("pull_request", out var pr))
            {
                var action = S(root, "action");
                var merged = S(pr, "merged") == "True";
                var status = action == "closed" ? (merged ? "merged" : "closed") : action is "opened" or "reopened" or "ready_for_review" ? "open" : null;
                if (status is not null)
                    list.Add(new GitEvent(repo, "pr", S(pr, "number"), null, S(pr, "title"), S(pr, "html_url"), status, $"{S(pr, "title")} {S(pr, "body")} {S(pr, "head", "ref")}"));
            }
            else if (eventName == "push" && root.TryGetProperty("commits", out var commits) && commits.ValueKind == JsonValueKind.Array)
            {
                foreach (var c in commits.EnumerateArray())
                    list.Add(new GitEvent(repo, "commit", null, S(c, "id"), S(c, "message").Split('\n')[0], S(c, "url"), null, S(c, "message")));
            }
        }
        else
        {
            var repo = S(root, "project", "path_with_namespace");
            if (eventName == "Merge Request Hook" && root.TryGetProperty("object_attributes", out var mr))
            {
                var state = S(mr, "state");
                var status = state switch { "merged" => "merged", "closed" => "closed", "opened" => "open", _ => null };
                if (status is not null)
                    list.Add(new GitEvent(repo, "pr", S(mr, "iid"), null, S(mr, "title"), S(mr, "url"), status, $"{S(mr, "title")} {S(mr, "description")} {S(mr, "source_branch")}"));
            }
            else if (eventName == "Push Hook" && root.TryGetProperty("commits", out var commits) && commits.ValueKind == JsonValueKind.Array)
            {
                foreach (var c in commits.EnumerateArray())
                    list.Add(new GitEvent(repo, "commit", null, S(c, "id"), S(c, "title").Length > 0 ? S(c, "title") : S(c, "message").Split('\n')[0], S(c, "url"), null, S(c, "message")));
            }
        }
        return list;
    }

    public static string RepoPath(string repoUrl)
    {
        var s = repoUrl[(repoUrl.IndexOf("://", StringComparison.Ordinal) + 3)..];
        return s[(s.IndexOf('/') + 1)..].Trim('/');
    }
}

public sealed partial class WorkModule
{
    public void MapGitWebhookEndpoints(IEndpointRouteBuilder root)
    {
        // Nhận webhook từ GitHub/GitLab — xác thực bằng secret riêng của từng kết nối repo, không cần đăng nhập.
        root.MapPost("/api/v1/integrations/git/{cid:guid}", async (Guid cid, HttpRequest req, TwDbContext db, CancellationToken ct) =>
        {
            var conn = await db.Set<RepoConnection>().FirstOrDefaultAsync(x => x.Id == cid, ct);
            if (conn is null || string.IsNullOrEmpty(conn.WebhookSecret)) return Results.NotFound();

            using var ms = new MemoryStream();
            await req.Body.CopyToAsync(ms, ct);
            var body = ms.ToArray();
            var ok = conn.Provider == RepoProvider.GitHub
                ? GitWebhook.VerifyGitHub(conn.WebhookSecret, body, req.Headers["X-Hub-Signature-256"].ToString())
                : GitWebhook.VerifyGitLab(conn.WebhookSecret, req.Headers["X-Gitlab-Token"].ToString());
            if (!ok) return Results.Unauthorized();

            var eventName = conn.Provider == RepoProvider.GitHub ? req.Headers["X-GitHub-Event"].ToString() : req.Headers["X-Gitlab-Event"].ToString();
            JsonElement payload;
            try { payload = JsonDocument.Parse(body).RootElement; }
            catch (JsonException) { return Results.BadRequest(new { error = "Payload không phải JSON." }); }

            var p = await db.Set<Project>().FirstOrDefaultAsync(x => x.Id == conn.ProjectId, ct);
            if (p is null) return Results.NotFound();
            var provider = conn.Provider.ToString().ToLowerInvariant();
            var repoPath = GitWebhook.RepoPath(conn.RepoUrl);
            var states = await db.Set<WorkflowState>().Where(s => s.ProjectId == p.Id).OrderBy(s => s.Position).ToListAsync(ct);

            var linked = 0;
            foreach (var ev in GitWebhook.Parse(conn.Provider, eventName, payload))
            {
                if (!string.Equals(ev.Repo, repoPath, StringComparison.OrdinalIgnoreCase)) continue;
                foreach (var seq in GitWebhook.FindSequences(p.Key, ev.Text))
                {
                    var item = await db.Set<WorkItem>().FirstOrDefaultAsync(i => i.ProjectId == p.Id && i.Sequence == seq, ct);
                    if (item is null) continue;
                    var code = $"{p.Key}-{item.Sequence}";
                    if (ev.Kind == "commit")
                    {
                        var sha = ev.Sha ?? "";
                        var key = $"{repoPath}@{sha[..Math.Min(7, sha.Length)]}";
                        if (await db.Set<ItemExternalRef>().AnyAsync(x => x.ItemId == item.Id && x.ExternalKey == key, ct)) continue;
                        db.Add(new ItemExternalRef { ItemId = item.Id, Provider = provider, Kind = "commit", ExternalKey = key, Url = ev.Url, Title = Trunc(ev.Title, 200) });
                        ActivityLog.Add(db, item.Id, null, "git", "commit", null, key);
                        linked++;
                        continue;
                    }

                    var prKey = $"{repoPath}!{ev.Number}";
                    var r = await db.Set<ItemExternalRef>().FirstOrDefaultAsync(x => x.ItemId == item.Id && x.ExternalKey == prKey, ct);
                    var oldStatus = r?.Status;
                    if (r is null) { r = new ItemExternalRef { ItemId = item.Id, Provider = provider, Kind = "pr", ExternalKey = prKey }; db.Add(r); }
                    r.Url = ev.Url; r.Title = Trunc(ev.Title, 200); r.Status = ev.Status;
                    if (oldStatus != ev.Status) { ActivityLog.Add(db, item.Id, null, "git", "pull_request", oldStatus, $"{prKey} {ev.Status}"); linked++; }

                    var cur = states.FirstOrDefault(s => s.Id == item.StateId)?.Group;
                    StateGroup? target = ev.Status switch
                    {
                        "merged" when cur is not (StateGroup.Completed or StateGroup.Cancelled) => StateGroup.Completed,
                        "open" when cur is StateGroup.Backlog or StateGroup.Unstarted => StateGroup.Started,
                        _ => null,
                    };
                    var to = target is null ? null : states.FirstOrDefault(s => s.Group == target);
                    if (to is not null && to.Id != item.StateId)
                    {
                        ActivityLog.Add(db, item.Id, null, "automated", "state", item.StateId.ToString(), to.Id.ToString());
                        item.StateId = to.Id;
                        item.CompletedAt = WorkflowGuard.DoneGroups.Contains(to.Group) ? item.CompletedAt ?? DateTimeOffset.UtcNow : null;
                    }
                }
            }
            conn.LastSyncAt = DateTimeOffset.UtcNow;
            await db.SaveChangesAsync(ct);
            return Results.Ok(new { linked });
        }).AllowAnonymous().WithTags("Integrations").ExcludeFromDescription();
    }

    static string Trunc(string s, int n) => s.Length > n ? s[..n] : s;
}
