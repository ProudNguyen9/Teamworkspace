using System.Net;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using Xunit;

namespace TeamWorkspace.Tests;

[Collection("api")]
public sealed class CollabStateTests(ApiFactory factory) : ApiTestBase(factory)
{
    private async Task<(string slug, string pid)> CreateWorkspaceProject(HttpClient c)
    {
        var ws = await c.PostAsJsonAsync("/api/v1/workspaces", new { name = "Collab Test " + Guid.NewGuid().ToString("N")[..8] });
        ws.EnsureSuccessStatusCode();
        var slug = Data(await ws.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("slug").GetString()!;
        var pj = await c.PostAsJsonAsync($"/api/v1/workspaces/{slug}/projects", new { name = "Collab PJ", key = "CLB" });
        pj.EnsureSuccessStatusCode();
        var pid = Data(await pj.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("id").GetString()!;
        return (slug, pid);
    }

    private static string State(string value) => Convert.ToBase64String(Encoding.UTF8.GetBytes(value));

    [Fact]
    public async Task Collab_state_uses_optimistic_revision_and_survives_roundtrip()
    {
        var c = Authed(await LoginAsync());
        var (slug, pid) = await CreateWorkspaceProject(c);
        var page = await c.PostAsJsonAsync($"/api/v1/workspaces/{slug}/projects/{pid}/pages", new { title = "Wiki CRDT" });
        page.EnsureSuccessStatusCode();
        var pageId = Data(await page.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("id").GetString()!;
        var url = $"/api/v1/workspaces/{slug}/projects/{pid}/pages/{pageId}/collab-state";
        var state1 = State("state-v1");

        var save = await c.PutAsJsonAsync(url, new { collabState = state1, baseRevision = 0, contentHtml = "<p>Nội dung v1</p>" });
        save.EnsureSuccessStatusCode();
        Assert.Equal(1, Data(await save.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("revision").GetInt32());

        var stale = await c.PutAsJsonAsync(url, new { collabState = state1, baseRevision = 0, contentHtml = "<p>stale</p>" });
        Assert.Equal(HttpStatusCode.Conflict, stale.StatusCode);

        var state2 = State("state-v2");
        var retry = await c.PutAsJsonAsync(url, new { collabState = state2, baseRevision = 1, contentHtml = "<p>Nội dung v2</p>" });
        retry.EnsureSuccessStatusCode();
        Assert.Equal(2, Data(await retry.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("revision").GetInt32());

        var detail = await c.GetFromJsonAsync<JsonElement>($"/api/v1/workspaces/{slug}/projects/{pid}/pages/{pageId}");
        var d = Data(detail);
        Assert.Equal(2, d.GetProperty("collabRevision").GetInt32());
        Assert.Equal(state2, d.GetProperty("collabState").GetString());
        Assert.Contains("Nội dung v2", d.GetProperty("contentHtml").GetString());
    }

    [Fact]
    public async Task Html_restore_resets_collab_state_and_locked_page_rejects_state_save()
    {
        var c = Authed(await LoginAsync());
        var (slug, pid) = await CreateWorkspaceProject(c);
        var page = await c.PostAsJsonAsync($"/api/v1/workspaces/{slug}/projects/{pid}/pages", new { title = "Wiki reset" });
        var pageId = Data(await page.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("id").GetString()!;
        var stateUrl = $"/api/v1/workspaces/{slug}/projects/{pid}/pages/{pageId}/collab-state";
        var state1 = State("state-before-restore");
        (await c.PutAsJsonAsync(stateUrl, new { collabState = state1, baseRevision = 0, contentHtml = "<p>v1</p>" })).EnsureSuccessStatusCode();

        // Restore/patch HTML ngoài editor phải reset CRDT state, nếu không editor sẽ merge lại nội dung cũ.
        (await c.PatchAsJsonAsync($"/api/v1/workspaces/{slug}/projects/{pid}/pages/{pageId}", new { contentHtml = "<p>restored html</p>" })).EnsureSuccessStatusCode();
        var detail = Data(await c.GetFromJsonAsync<JsonElement>($"/api/v1/workspaces/{slug}/projects/{pid}/pages/{pageId}"));
        Assert.Equal(JsonValueKind.Null, detail.GetProperty("collabState").ValueKind);
        Assert.Equal(2, detail.GetProperty("collabRevision").GetInt32());

        (await c.PatchAsJsonAsync($"/api/v1/workspaces/{slug}/projects/{pid}/pages/{pageId}", new { isLocked = true })).EnsureSuccessStatusCode();
        var locked = await c.PutAsJsonAsync(stateUrl, new { collabState = State("locked-state"), baseRevision = 2, contentHtml = "<p>locked</p>" });
        Assert.Equal(HttpStatusCode.BadRequest, locked.StatusCode);
    }

    [Fact]
    public async Task Outsider_cannot_write_collab_state()
    {
        var owner = Authed(await LoginAsync());
        var (slug, pid) = await CreateWorkspaceProject(owner);
        var page = await owner.PostAsJsonAsync($"/api/v1/workspaces/{slug}/projects/{pid}/pages", new { title = "Private wiki" });
        var pageId = Data(await page.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("id").GetString()!;
        var outsider = Authed(await LoginAsync("student1@teamworkspace.local"));
        var res = await outsider.PutAsJsonAsync($"/api/v1/workspaces/{slug}/projects/{pid}/pages/{pageId}/collab-state",
            new { collabState = State("outsider"), baseRevision = 0, contentHtml = "<p>outsider</p>" });
        Assert.True(res.StatusCode is HttpStatusCode.Forbidden or HttpStatusCode.NotFound, "outsider status " + res.StatusCode);
    }
}
