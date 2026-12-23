using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.Configuration;

namespace TeamWorkspace.Tests;

/// <summary>Test server chạy thật với database LocalDB riêng cho mỗi lần chạy test — không đụng dev data.</summary>
public sealed class ApiFactory : WebApplicationFactory<Program>
{
    public static readonly string DbName = "DNTUTeamWorkspace_Tests_" + Guid.NewGuid().ToString("N")[..8];

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseSetting("Integration:Mode", "Standalone");
        builder.ConfigureAppConfiguration((_, cfg) =>
        {
            cfg.AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["ConnectionStrings:Default"] = $"Server=(localdb)\\MSSQLLocalDB;Database={DbName};Trusted_Connection=True;Encrypt=False;TrustServerCertificate=True",
                // Redis test: nếu không có redis thì connection sẽ lỗi ngầm (abortConnect=false) — không ảnh hưởng test
                ["ConnectionStrings:Redis"] = "localhost:6379,abortConnect=false,connectTimeout=500",
            });
        });
    }
}

[CollectionDefinition(Name)]
public sealed class ApiCollection : ICollectionFixture<ApiFactory>
{
    public const string Name = "api";
}

/// <summary>Helper: login dev seed admin + gọi API json.</summary>
public abstract class ApiTestBase(ApiFactory factory)
{
    protected readonly ApiFactory Factory = factory;
    protected readonly HttpClient Client = factory.CreateClient();

    protected async Task<string> LoginAsync(string email = "admin@teamworkspace.local", string password = "TeamWorkspace.Test#2026")
    {
        var res = await Client.PostAsJsonAsync("/api/v1/auth/login", new { email, password });
        res.EnsureSuccessStatusCode();
        var json = await res.Content.ReadFromJsonAsync<JsonElement>();
        return json.GetProperty("data").GetProperty("accessToken").GetString()!;
    }

    protected HttpClient Authed(string token)
    {
        var c = Factory.CreateClient();
        c.DefaultRequestHeaders.Authorization = new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", token);
        return c;
    }

    // auth endpoints dùng envelope {data} (tương thích SkillBridge), các endpoint khác trả raw JSON
    protected static JsonElement Data(JsonElement json) =>
        json.ValueKind == JsonValueKind.Object && json.TryGetProperty("data", out var d) ? d : json;
}
