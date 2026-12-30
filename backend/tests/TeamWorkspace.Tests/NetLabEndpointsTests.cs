using System.Net;
using System.Net.Http.Json;
using System.Text.Json;

namespace TeamWorkspace.Tests;

[Collection(ApiCollection.Name)]
public sealed class NetLabEndpointsTests(ApiFactory factory) : ApiTestBase(factory)
{
    [Fact]
    public async Task Network_project_crud_conflict_share_and_kind_guard()
    {
        var token = await LoginAsync();
        var client = Authed(token);
        var wsRes = await client.PostAsJsonAsync("/api/v1/workspaces", new { name = "Net Lab WS " + Guid.NewGuid().ToString("N")[..6] });
        wsRes.EnsureSuccessStatusCode();
        var wsSlug = (await wsRes.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("slug").GetString()!;

        // 1. Tạo project Software → gọi /network phải bị chặn 400
        var swProjRes = await client.PostAsJsonAsync($"/api/v1/workspaces/{wsSlug}/projects", new { name = "SW Only", key = "SWO", kind = "Software" });
        swProjRes.EnsureSuccessStatusCode();
        var swPid = (await swProjRes.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("id").GetString();
        var badGet = await client.GetAsync($"/api/v1/workspaces/{wsSlug}/projects/{swPid}/network");
        Assert.Equal(HttpStatusCode.BadRequest, badGet.StatusCode);

        // 2. Tạo project Network → GET/PUT/409/Share
        var netProjRes = await client.PostAsJsonAsync($"/api/v1/workspaces/{wsSlug}/projects", new { name = "CCNA Data Center", key = "NET", kind = "Network" });
        netProjRes.EnsureSuccessStatusCode();
        var netPid = (await netProjRes.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("id").GetString();

        var doc1 = await client.GetFromJsonAsync<JsonElement>($"/api/v1/workspaces/{wsSlug}/projects/{netPid}/network");
        var initialUpdatedAt = doc1.GetProperty("updatedAt").GetString();

        var saveOk = await client.PutAsJsonAsync($"/api/v1/workspaces/{wsSlug}/projects/{netPid}/network", new
        {
            topologyJson = "{\"version\":1,\"devices\":[],\"links\":[]}",
            baseUpdatedAt = initialUpdatedAt,
        });
        Assert.Equal(HttpStatusCode.OK, saveOk.StatusCode);

        // Lưu với baseUpdatedAt cũ → phải trả 409 Conflict
        var saveConflict = await client.PutAsJsonAsync($"/api/v1/workspaces/{wsSlug}/projects/{netPid}/network", new
        {
            topologyJson = "{\"version\":1,\"devices\":[],\"links\":[]}",
            baseUpdatedAt = initialUpdatedAt,
        });
        Assert.Equal(HttpStatusCode.Conflict, saveConflict.StatusCode);

        // Bật link chia sẻ read-only → anonymous GET đọc được
        var shareRes = await client.PostAsJsonAsync($"/api/v1/workspaces/{wsSlug}/projects/{netPid}/network/share", new { enable = true });
        shareRes.EnsureSuccessStatusCode();
        var shareToken = (await shareRes.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("token").GetString();
        Assert.False(string.IsNullOrWhiteSpace(shareToken));

        var anonClient = Factory.CreateClient();
        var sharedDoc = await anonClient.GetFromJsonAsync<JsonElement>($"/api/v1/net/shared/{shareToken}");
        Assert.Equal("CCNA Data Center", sharedDoc.GetProperty("projectName").GetString());
    }
}
