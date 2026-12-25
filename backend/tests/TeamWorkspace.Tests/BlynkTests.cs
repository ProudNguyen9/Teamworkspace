using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.AspNetCore.SignalR;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using TeamWorkspace.Modules.IotLab;

namespace TeamWorkspace.Tests;

public sealed class BlynkDeviceTests
{
    private sealed class Cloud(params HttpResponseMessage[] replies) : HttpMessageHandler
    {
        public List<Uri> Requests { get; } = [];

        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken ct)
        {
            Requests.Add(request.RequestUri!);
            return Task.FromResult(replies[Requests.Count - 1]);
        }
    }

    private static HttpResponseMessage Ok(string text = "") => new(HttpStatusCode.OK) { Content = new StringContent(text) };

    [Fact]
    public async Task Switch_changes_reach_the_sim_and_only_changed_readings_are_published()
    {
        var cloud = new Cloud(Ok("0"), Ok(), Ok("1"), Ok("\"1\""), Ok());
        using var http = new HttpClient(cloud);
        var device = new BlynkDevice(http, "sgp1.blynk.cloud", "test&token");
        var readings = new Dictionary<int, double> { [1] = 23.5, [2] = 60 };
        var off = await device.SyncAsync([0], readings, default);
        var on = await device.SyncAsync([0], readings, default);
        readings[1] = -1.5;
        await device.SyncAsync([0], readings, default);

        Assert.Equal(0, off.Values[0]);
        Assert.Equal(1, on.Values[0]);
        Assert.Equal(23.5, on.Values[1]);
        Assert.Equal(5, cloud.Requests.Count);
        Assert.Equal("https://sgp1.blynk.cloud/external/api/get?token=test%26token&v0", cloud.Requests[0].AbsoluteUri);
        Assert.Equal("/external/api/batch/update?token=test%26token&v1=23.5&v2=60", cloud.Requests[1].PathAndQuery);
        Assert.Equal("/external/api/update?token=test%26token&v1=-1.5", cloud.Requests[4].PathAndQuery);
    }

    [Fact]
    public async Task Region_redirect_keeps_the_original_operation_and_multiple_switches()
    {
        var redirect = new HttpResponseMessage(HttpStatusCode.PermanentRedirect);
        redirect.Headers.Location = new Uri("https://fra1.blynk.cloud/ignored?token=other");
        var cloud = new Cloud(redirect, Ok("""{"v0":1,"v4":"0"}"""), Ok());
        using var http = new HttpClient(cloud);
        var frame = await new BlynkDevice(http, "blynk.cloud", "test")
            .SyncAsync([0, 4], new() { [5] = 11 }, default);

        Assert.Equal(1, frame.Values[0]);
        Assert.Equal(0, frame.Values[4]);
        Assert.Equal("https://fra1.blynk.cloud/external/api/get?token=test&v0&v4", cloud.Requests[1].AbsoluteUri);
        Assert.Equal("fra1.blynk.cloud", cloud.Requests[2].Host);
    }

    [Fact]
    public async Task Invalid_or_conflicting_mappings_never_reach_the_device()
    {
        var cloud = new Cloud();
        using var http = new HttpClient(cloud);
        var device = new BlynkDevice(http, "blynk.cloud", "test");
        await Assert.ThrowsAsync<HubException>(() => device.SyncAsync([0], new() { [0] = 1 }, default));
        await Assert.ThrowsAsync<HubException>(() => device.SyncAsync([256], [], default));
        await Assert.ThrowsAsync<HubException>(() => device.SyncAsync([], new() { [5] = double.NaN }, default));
        Assert.Empty(cloud.Requests);
    }

    [Fact]
    public async Task No_credentials_in_errors_or_cross_host_redirects_and_failed_writes_are_retried()
    {
        var redirect = new HttpResponseMessage(HttpStatusCode.PermanentRedirect);
        redirect.Headers.Location = new Uri("https://blynk.cloud.example.org/");
        var cloud = new Cloud(redirect, new(HttpStatusCode.BadRequest) { Content = new StringContent("test-private") }, Ok());
        using var http = new HttpClient(cloud);
        var device = new BlynkDevice(http, "blynk.cloud", "test-private");
        Task<BlynkFrame> Send() => device.SyncAsync([], new() { [1] = 36 }, default);
        await Assert.ThrowsAsync<HubException>(Send);
        var error = await Assert.ThrowsAsync<HubException>(Send);
        Assert.DoesNotContain("test-private", error.ToString());
        await Send();
        Assert.Equal(3, cloud.Requests.Count);
        Assert.All(cloud.Requests, uri => Assert.Equal("blynk.cloud", uri.Host));
    }

    [Theory]
    [InlineData("{}")]
    [InlineData("2")]
    [InlineData("not-json")]
    public async Task Missing_or_non_binary_switch_does_not_drive_a_pin_or_publish_data(string body)
    {
        var cloud = new Cloud(Ok(body));
        using var http = new HttpClient(cloud);
        var device = new BlynkDevice(http, "blynk.cloud", "test");
        await Assert.ThrowsAsync<HubException>(() => device.SyncAsync([0], new() { [1] = 30 }, default));
        Assert.Single(cloud.Requests);
    }
}

[Collection("api")]
public sealed class BlynkAccessTests(ApiFactory factory) : ApiTestBase(factory)
{
    [Fact]
    public async Task Device_configuration_is_scoped_to_the_project_and_never_returns_the_token()
    {
        var owner = Authed(await LoginAsync());
        var ws = await owner.PostAsJsonAsync("/api/v1/workspaces", new { name = "IoT " + Guid.NewGuid().ToString("N")[..8] });
        var slug = Data(await ws.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("slug").GetString();
        var root = $"/api/v1/workspaces/{slug}/projects";
        async Task<Guid> Create(string key)
        {
            var res = await owner.PostAsJsonAsync(root, new { name = key, key, kind = "Iot" });
            res.EnsureSuccessStatusCode();
            return Data(await res.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("id").GetGuid();
        }

        var first = await Create("ONE");
        var second = await Create("TWO");
        var path = $"{root}/{first}/iot/blynk";
        Factory.Services.GetRequiredService<IConfiguration>()[$"Blynk:Projects:{first}:AuthToken"] = "test-private";
        var status = await owner.GetFromJsonAsync<JsonElement>(path);
        Assert.True(status.GetProperty("configured").GetBoolean());
        Assert.DoesNotContain("test-private", status.ToString());
        Assert.False((await owner.GetFromJsonAsync<JsonElement>($"{root}/{second}/iot/blynk")).GetProperty("configured").GetBoolean());
        Assert.Equal(HttpStatusCode.Unauthorized, (await Client.GetAsync(path)).StatusCode);
        var outsider = Authed(await LoginAsync("student1@teamworkspace.local"));
        Assert.True((await outsider.GetAsync(path)).StatusCode is HttpStatusCode.Forbidden or HttpStatusCode.NotFound);
    }
}
