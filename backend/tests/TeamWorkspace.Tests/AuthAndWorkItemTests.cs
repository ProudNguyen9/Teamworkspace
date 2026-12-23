using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Xunit;

namespace TeamWorkspace.Tests;

[Collection("api")]
public sealed class AuthTests(ApiFactory factory) : ApiTestBase(factory)
{
    [Fact]
    public async Task OpenApi_document_can_be_generated_for_the_frontend()
    {
        var document = await Client.GetFromJsonAsync<JsonElement>("/openapi/v1.json");
        Assert.True(document.GetProperty("paths").TryGetProperty("/api/v1/workspaces/{slug}/items", out _));
    }

    [Fact]
    public async Task Health_returns_ok()
    {
        var res = await Client.GetAsync("/health");
        Assert.Equal(HttpStatusCode.OK, res.StatusCode);
    }

    [Fact]
    public async Task Login_dev_admin_works()
    {
        var token = await LoginAsync();
        Assert.False(string.IsNullOrEmpty(token));
    }

    [Fact]
    public async Task Login_wrong_password_fails()
    {
        var res = await Client.PostAsJsonAsync("/api/v1/auth/login", new { email = "admin@teamworkspace.local", password = "wrong-pass" });
        Assert.NotEqual(HttpStatusCode.OK, res.StatusCode);
    }

    [Fact]
    public async Task Unauthenticated_request_is_401()
    {
        var res = await Client.GetAsync("/api/v1/workspaces");
        Assert.Equal(HttpStatusCode.Unauthorized, res.StatusCode);
    }

    [Fact]
    public async Task Me_returns_permissions_for_casl()
    {
        var token = await LoginAsync();
        var res = await Authed(token).GetAsync("/api/v1/auth/me");
        res.EnsureSuccessStatusCode();
        var json = await res.Content.ReadFromJsonAsync<JsonElement>();
        Assert.True(Data(json).TryGetProperty("workspaces", out _) || Data(json).TryGetProperty("Workspaces", out _));
    }
}

[Collection("api")]
public sealed class WorkItemFlowTests(ApiFactory factory) : ApiTestBase(factory)
{
    private async Task<(string slug, string pid)> CreateWorkspaceProject(HttpClient c, string suffix)
    {
        var name = "Test WS " + suffix + Guid.NewGuid().ToString("N")[..6];
        var ws = await c.PostAsJsonAsync("/api/v1/workspaces", new { name });
        Assert.True(ws.IsSuccessStatusCode, "ws create: " + ws.StatusCode + " " + await ws.Content.ReadAsStringAsync());
        var wsJson = Data(await ws.Content.ReadFromJsonAsync<JsonElement>());
        var slug = wsJson.GetProperty("slug").GetString()!;
        var pj = await c.PostAsJsonAsync($"/api/v1/workspaces/{slug}/projects", new { name = "Test PJ", key = "TPJ" });
        Assert.True(pj.IsSuccessStatusCode, "pj create: " + pj.StatusCode + " " + await pj.Content.ReadAsStringAsync());
        var pjJson = await pj.Content.ReadFromJsonAsync<JsonElement>();
        return (slug, Data(pjJson).GetProperty("id").GetString()!);
    }

    [Fact]
    public async Task Full_item_lifecycle()
    {
        var token = await LoginAsync();
        var c = Authed(token);
        var (slug, pid) = await CreateWorkspaceProject(c, "lc");

        // states được seed sẵn khi tạo project
        var states = await c.GetFromJsonAsync<JsonElement>($"/api/v1/workspaces/{slug}/projects/{pid}/states");
        var stateId = Data(states)[0].GetProperty("id").GetString()!;

        // tạo item
        var create = await c.PostAsJsonAsync($"/api/v1/workspaces/{slug}/projects/{pid}/items", new { title = "Việc test lifecycle", stateId });
        Assert.True(create.StatusCode is HttpStatusCode.OK or HttpStatusCode.Created, "create: " + create.StatusCode);
        var created = Data(await create.Content.ReadFromJsonAsync<JsonElement>());
        var iid = created.GetProperty("id").GetString()!;

        // list chứa item
        var list = await c.GetFromJsonAsync<JsonElement>($"/api/v1/workspaces/{slug}/projects/{pid}/items");
        Assert.Contains(Data(list).GetProperty("items").EnumerateArray(), x => x.GetProperty("id").GetString() == iid);

        // patch priority
        var upd = await c.PatchAsJsonAsync($"/api/v1/workspaces/{slug}/projects/{pid}/items/{iid}", new { priority = "High" });
        upd.EnsureSuccessStatusCode();

        // comment + activity
        var cm = await c.PostAsJsonAsync($"/api/v1/workspaces/{slug}/projects/{pid}/items/{iid}/comments", new { bodyHtml = "<p>binh luan test</p>" });
        Assert.True(cm.StatusCode is HttpStatusCode.OK or HttpStatusCode.Created);
        var act = await c.GetFromJsonAsync<JsonElement>($"/api/v1/workspaces/{slug}/projects/{pid}/items/{iid}/activity");
        Assert.True(Data(act).GetArrayLength() > 0);

        // archive + restore
        (await c.PostAsJsonAsync($"/api/v1/workspaces/{slug}/projects/{pid}/items/{iid}/archive", new { })).EnsureSuccessStatusCode();
        (await c.PostAsJsonAsync($"/api/v1/workspaces/{slug}/projects/{pid}/items/{iid}/archive?restore=true", new { })).EnsureSuccessStatusCode();
    }

    [Fact]
    public async Task Validation_error_format_consistent()
    {
        var token = await LoginAsync();
        var c = Authed(token);
        var (slug, pid) = await CreateWorkspaceProject(c, "val");
        var res = await c.PostAsJsonAsync($"/api/v1/workspaces/{slug}/projects/{pid}/items", new { title = "" });
        Assert.True(res.StatusCode is HttpStatusCode.BadRequest or (HttpStatusCode)422, "status: " + res.StatusCode);
        var json = await res.Content.ReadFromJsonAsync<JsonElement>();
        Assert.True(json.TryGetProperty("error", out _) || json.TryGetProperty("errors", out _) || json.TryGetProperty("message", out _));
    }

    [Fact]
    public async Task Validation_messages_are_readable_vietnamese()
    {
        var c = Authed(await LoginAsync());
        var (slug, pid) = await CreateWorkspaceProject(c, "msg");
        var res = await c.PostAsJsonAsync($"/api/v1/workspaces/{slug}/projects/{pid}/items", new { title = "" });
        var json = await res.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal("Tiêu đề là bắt buộc.", json.GetProperty("errors").GetProperty("title")[0].GetString());
    }

    [Fact]
    public async Task Workspace_name_can_be_reused_after_deletion()
    {
        var c = Authed(await LoginAsync());
        var name = "Không gian của " + Guid.NewGuid().ToString("N")[..6];
        var first = await (await c.PostAsJsonAsync("/api/v1/workspaces", new { name })).Content.ReadFromJsonAsync<JsonElement>();
        var firstSlug = first.GetProperty("slug").GetString();
        Assert.Equal(HttpStatusCode.NoContent, (await c.DeleteAsync($"/api/v1/workspaces/{firstSlug}")).StatusCode);

        var again = await c.PostAsJsonAsync("/api/v1/workspaces", new { name });
        Assert.Equal(HttpStatusCode.Created, again.StatusCode);
        var second = await again.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal(firstSlug + "-2", second.GetProperty("slug").GetString());
    }

    [Fact]
    public async Task Outsider_cannot_access_workspace()
    {
        var owner = Authed(await LoginAsync());
        var (slug, _) = await CreateWorkspaceProject(owner, "perm");
        // student1 không phải member của workspace mới này
        var outsider = Authed(await LoginAsync("student1@teamworkspace.local"));
        var res = await outsider.GetAsync($"/api/v1/workspaces/{slug}/projects");
        Assert.True(res.StatusCode is HttpStatusCode.Forbidden or HttpStatusCode.NotFound, "outsider status: " + res.StatusCode);
    }

    [Fact]
    public async Task Import_csv_creates_items()
    {
        var c = Authed(await LoginAsync());
        var (slug, pid) = await CreateWorkspaceProject(c, "imp");
        var res = await c.PostAsJsonAsync($"/api/v1/workspaces/{slug}/projects/{pid}/import",
            new { csv = "title,state,priority\n\"Việc A\",,High\n\"Việc B, có phẩy\",,Low" });
        res.EnsureSuccessStatusCode();
        var json = Data(await res.Content.ReadFromJsonAsync<JsonElement>());
        Assert.Equal(2, json.GetProperty("created").GetInt32());
    }

    [Fact]
    public async Task Subscriber_filter_and_analytics_shape()
    {
        var c = Authed(await LoginAsync());
        var (slug, pid) = await CreateWorkspaceProject(c, "ana");
        var create = await c.PostAsJsonAsync($"/api/v1/workspaces/{slug}/projects/{pid}/items", new { title = "Việc theo dõi" });
        create.EnsureSuccessStatusCode();
        var item = Data(await create.Content.ReadFromJsonAsync<JsonElement>());
        var iid = item.GetProperty("id").GetString()!;
        (await c.PostAsJsonAsync($"/api/v1/workspaces/{slug}/projects/{pid}/items/{iid}/subscribe", new { })).EnsureSuccessStatusCode();

        var meRes = await c.GetFromJsonAsync<JsonElement>("/api/v1/auth/me");
        var meId = Data(meRes).GetProperty("id").GetString()!;
        var filtered = await c.GetFromJsonAsync<JsonElement>($"/api/v1/workspaces/{slug}/projects/{pid}/items?subscriberId={meId}&includeSubtasks=true");
        Assert.Contains(Data(filtered).GetProperty("items").EnumerateArray(), x => x.GetProperty("id").GetString() == iid);

        var analytics = await c.GetFromJsonAsync<JsonElement>($"/api/v1/workspaces/{slug}/analytics");
        var a = Data(analytics);
        Assert.True(a.TryGetProperty("totalItems", out _));
        Assert.True(a.TryGetProperty("byState", out _));
        Assert.True(a.TryGetProperty("velocity", out _));
        Assert.True(a.TryGetProperty("workload", out _));
    }

    [Fact]
    public async Task Module_items_endpoint_roundtrip()
    {
        var c = Authed(await LoginAsync());
        var (slug, pid) = await CreateWorkspaceProject(c, "mod");
        var item = await c.PostAsJsonAsync($"/api/v1/workspaces/{slug}/projects/{pid}/items", new { title = "Việc module" });
        var iid = Data(await item.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("id").GetString()!;
        var mod = await c.PostAsJsonAsync($"/api/v1/workspaces/{slug}/projects/{pid}/modules", new { name = "Module test" });
        mod.EnsureSuccessStatusCode();
        var mid = Data(await mod.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("id").GetString()!;

        (await c.PostAsJsonAsync($"/api/v1/workspaces/{slug}/projects/{pid}/modules/{mid}/items", new { add = new[] { iid }, remove = Array.Empty<string>() })).EnsureSuccessStatusCode();
        var rows = await c.GetFromJsonAsync<JsonElement>($"/api/v1/workspaces/{slug}/projects/{pid}/modules/{mid}/items");
        Assert.Contains(Data(rows).EnumerateArray(), x => x.GetProperty("id").GetString() == iid);
    }


    [Fact]
    public async Task Public_page_share_roundtrip()
    {
        var c = Authed(await LoginAsync());
        var (slug, pid) = await CreateWorkspaceProject(c, "shr");
        var page = await c.PostAsJsonAsync($"/api/v1/workspaces/{slug}/projects/{pid}/pages", new { title = "Tài liệu public" });
        page.EnsureSuccessStatusCode();
        var pageId = Data(await page.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("id").GetString()!;
        (await c.PatchAsJsonAsync($"/api/v1/workspaces/{slug}/projects/{pid}/pages/{pageId}", new { contentHtml = "<h2>Nội dung chia sẻ</h2>" })).EnsureSuccessStatusCode();

        var share = await c.PostAsJsonAsync($"/api/v1/workspaces/{slug}/projects/{pid}/pages/{pageId}/share?enable=true", new { });
        share.EnsureSuccessStatusCode();
        var shareId = Data(await share.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("shareId").GetString()!;

        var anonymous = Factory.CreateClient();
        var pub = await anonymous.GetAsync($"/api/v1/public/pages/{shareId}");
        pub.EnsureSuccessStatusCode();
        var pubJson = await pub.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal("Tài liệu public", pubJson.GetProperty("title").GetString());

        (await c.PostAsJsonAsync($"/api/v1/workspaces/{slug}/projects/{pid}/pages/{pageId}/share?enable=false", new { })).EnsureSuccessStatusCode();
        var gone = await anonymous.GetAsync($"/api/v1/public/pages/{shareId}");
        Assert.Equal(HttpStatusCode.NotFound, gone.StatusCode);
    }

    [Fact]
    public async Task Join_project_and_favorite_folders()
    {
        var c = Authed(await LoginAsync());
        var (slug, pid) = await CreateWorkspaceProject(c, "fav");

        // creator đã là lead → join là idempotent
        Assert.Equal(HttpStatusCode.NoContent, (await c.PostAsJsonAsync($"/api/v1/workspaces/{slug}/projects/{pid}/join", new { })).StatusCode);

        (await c.PostAsJsonAsync($"/api/v1/workspaces/{slug}/favorites", new { targetType = "project", targetId = pid })).EnsureSuccessStatusCode();
        var folder = await c.PostAsJsonAsync($"/api/v1/workspaces/{slug}/favorite-folders", new { name = "Học kỳ 1" });
        folder.EnsureSuccessStatusCode();
        var folderId = Data(await folder.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("id").GetString()!;
        var favs = Data(await c.GetFromJsonAsync<JsonElement>($"/api/v1/workspaces/{slug}/favorites"));
        var favId = favs[0].GetProperty("id").GetString()!;

        (await c.PatchAsJsonAsync($"/api/v1/workspaces/{slug}/favorites/{favId}", new { folderId })).EnsureSuccessStatusCode();
        favs = Data(await c.GetFromJsonAsync<JsonElement>($"/api/v1/workspaces/{slug}/favorites"));
        Assert.Equal(folderId, favs[0].GetProperty("folderId").GetString());

        (await c.PatchAsJsonAsync($"/api/v1/workspaces/{slug}/favorite-folders/{folderId}", new { name = "Học kỳ 2" })).EnsureSuccessStatusCode();
        var folders = Data(await c.GetFromJsonAsync<JsonElement>($"/api/v1/workspaces/{slug}/favorite-folders"));
        Assert.Equal("Học kỳ 2", folders[0].GetProperty("name").GetString());

        (await c.DeleteAsync($"/api/v1/workspaces/{slug}/favorite-folders/{folderId}")).EnsureSuccessStatusCode();
        favs = Data(await c.GetFromJsonAsync<JsonElement>($"/api/v1/workspaces/{slug}/favorites"));
        Assert.Equal(1, favs.GetArrayLength());
        Assert.Equal(JsonValueKind.Null, favs[0].GetProperty("folderId").ValueKind);
        Assert.Equal(0, Data(await c.GetFromJsonAsync<JsonElement>($"/api/v1/workspaces/{slug}/favorite-folders")).GetArrayLength());
    }

    [Fact]
    public async Task Workspace_drafts_list_and_publish()
    {
        var c = Authed(await LoginAsync());
        var (slug, pid) = await CreateWorkspaceProject(c, "drf");
        (await c.PostAsJsonAsync($"/api/v1/workspaces/{slug}/projects/{pid}/items", new { title = "Việc chính thức" })).EnsureSuccessStatusCode();
        var draft = await c.PostAsJsonAsync($"/api/v1/workspaces/{slug}/projects/{pid}/items", new { title = "Ý tưởng nháp", isDraft = true });
        draft.EnsureSuccessStatusCode();
        var draftId = Data(await draft.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("id").GetString()!;

        var list = Data(await c.GetFromJsonAsync<JsonElement>($"/api/v1/workspaces/{slug}/drafts"));
        Assert.Equal(1, list.GetArrayLength());
        Assert.Equal("Ý tưởng nháp", list[0].GetProperty("title").GetString());
        Assert.Equal("TPJ", list[0].GetProperty("key").GetString()!.Split('-')[0]);

        (await c.PatchAsJsonAsync($"/api/v1/workspaces/{slug}/projects/{pid}/items/{draftId}", new { isDraft = false })).EnsureSuccessStatusCode();
        var after = Data(await c.GetFromJsonAsync<JsonElement>($"/api/v1/workspaces/{slug}/drafts"));
        Assert.Equal(0, after.GetArrayLength());
    }

}
