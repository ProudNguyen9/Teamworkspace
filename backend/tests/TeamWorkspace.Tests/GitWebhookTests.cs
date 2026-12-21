using System.Net;
using System.Net.Http.Json;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using TeamWorkspace.Modules.Work;
using Xunit;

namespace TeamWorkspace.Tests;

public sealed class GitWebhookUnitTests
{
    [Fact]
    public void FindSequences_matches_key_case_insensitive_and_ignores_embedded_text()
    {
        Assert.Equal([12, 7], GitWebhook.FindSequences("WEB", "Fix web-12 and WEB-7, not XWEB-3 or WEB-"));
        Assert.Empty(GitWebhook.FindSequences("WEB", null));
    }

    [Fact]
    public void VerifyGitHub_checks_hmac()
    {
        var body = Encoding.UTF8.GetBytes("{\"a\":1}");
        var sig = "sha256=" + Convert.ToHexString(HMACSHA256.HashData(Encoding.UTF8.GetBytes("s3"), body)).ToLowerInvariant();
        Assert.True(GitWebhook.VerifyGitHub("s3", body, sig));
        Assert.False(GitWebhook.VerifyGitHub("other", body, sig));
        Assert.False(GitWebhook.VerifyGitHub("s3", body, "sha256=zz"));
        Assert.False(GitWebhook.VerifyGitHub("s3", body, null));
    }

    [Fact]
    public void VerifyGitLab_compares_token()
    {
        Assert.True(GitWebhook.VerifyGitLab("tok", "tok"));
        Assert.False(GitWebhook.VerifyGitLab("tok", "nope"));
        Assert.False(GitWebhook.VerifyGitLab("", ""));
    }
}

[Collection("api")]
public sealed class GitWebhookTests(ApiFactory factory) : ApiTestBase(factory)
{
    static string Sign(string secret, string body)
        => "sha256=" + Convert.ToHexString(HMACSHA256.HashData(Encoding.UTF8.GetBytes(secret), Encoding.UTF8.GetBytes(body))).ToLowerInvariant();

    static HttpRequestMessage Req(string url, string body, string eventName, string sig)
    {
        var m = new HttpRequestMessage(HttpMethod.Post, url) { Content = new StringContent(body, Encoding.UTF8, "application/json") };
        m.Headers.Add("X-GitHub-Event", eventName);
        m.Headers.Add("X-Hub-Signature-256", sig);
        return m;
    }

    [Fact]
    public async Task Github_pull_request_links_task_and_merge_completes_it()
    {
        var c = Authed(await LoginAsync());
        var ws = await c.PostAsJsonAsync("/api/v1/workspaces", new { name = "Git WS " + Guid.NewGuid().ToString("N")[..8] });
        ws.EnsureSuccessStatusCode();
        var slug = Data(await ws.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("slug").GetString()!;
        var pj = await c.PostAsJsonAsync($"/api/v1/workspaces/{slug}/projects", new { name = "Git PJ", key = "GIT" });
        pj.EnsureSuccessStatusCode();
        var pid = Data(await pj.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("id").GetString()!;
        var itemRes = await c.PostAsJsonAsync($"/api/v1/workspaces/{slug}/projects/{pid}/items", new { title = "Việc có PR" });
        itemRes.EnsureSuccessStatusCode();
        var item = Data(await itemRes.Content.ReadFromJsonAsync<JsonElement>());
        var iid = item.GetProperty("id").GetString()!;
        var seq = item.GetProperty("sequence").GetInt32();

        var conn = await c.PostAsJsonAsync($"/api/v1/workspaces/{slug}/projects/{pid}/repos", new { provider = "GitHub", repoUrl = "https://github.com/nhom/do-an" });
        conn.EnsureSuccessStatusCode();
        var rid = (await conn.Content.ReadFromJsonAsync<JsonElement>()).GetString()!;
        var info = await c.GetFromJsonAsync<JsonElement>($"/api/v1/workspaces/{slug}/projects/{pid}/repos/{rid}/webhook");
        var url = new Uri(info.GetProperty("url").GetString()!).AbsolutePath;
        var secret = info.GetProperty("secret").GetString()!;

        string Pr(string action, bool merged) => JsonSerializer.Serialize(new
        {
            action,
            pull_request = new { number = 5, title = $"Làm GIT-{seq}", html_url = "https://github.com/nhom/do-an/pull/5", merged, body = "", head = new { @ref = "feat/x" } },
            repository = new { full_name = "nhom/do-an" },
        });

        // chữ ký sai → 401
        var bad = await Client.SendAsync(Req(url, Pr("opened", false), "pull_request", "sha256=" + new string('0', 64)));
        Assert.Equal(HttpStatusCode.Unauthorized, bad.StatusCode);

        // PR mở → liên kết + chuyển sang nhóm Started
        var openBody = Pr("opened", false);
        var open = await Client.SendAsync(Req(url, openBody, "pull_request", Sign(secret, openBody)));
        open.EnsureSuccessStatusCode();
        var refs = await c.GetFromJsonAsync<JsonElement>($"/api/v1/workspaces/{slug}/projects/{pid}/items/{iid}/external-refs");
        var r0 = Assert.Single(refs.EnumerateArray());
        Assert.Equal("pr", r0.GetProperty("kind").GetString());
        Assert.Equal("open", r0.GetProperty("status").GetString());
        Assert.Equal("nhom/do-an!5", r0.GetProperty("externalKey").GetString());

        // PR merge → status merged, item sang nhóm Completed
        var mergeBody = Pr("closed", true);
        (await Client.SendAsync(Req(url, mergeBody, "pull_request", Sign(secret, mergeBody)))).EnsureSuccessStatusCode();
        refs = await c.GetFromJsonAsync<JsonElement>($"/api/v1/workspaces/{slug}/projects/{pid}/items/{iid}/external-refs");
        Assert.Equal("merged", Assert.Single(refs.EnumerateArray()).GetProperty("status").GetString());
        var detail = Data(await c.GetFromJsonAsync<JsonElement>($"/api/v1/workspaces/{slug}/projects/{pid}/items/{iid}"));
        Assert.False(string.IsNullOrEmpty(detail.GetProperty("completedAt").GetString()));
    }
}
