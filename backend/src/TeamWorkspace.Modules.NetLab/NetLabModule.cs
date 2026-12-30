using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using TeamWorkspace.SharedKernel;

namespace TeamWorkspace.Modules.NetLab;

public sealed partial class NetLabModule : IModule
{
    public string Name => "NetLab";

    public void ConfigureServices(IServiceCollection services, IConfiguration config)
    {
        services.AddSingleton<NetSimManager>();
        services.AddHostedService<NetSimReaper>();
    }

    public void ConfigureModel(ModelBuilder model)
    {
        model.Entity<NetProject>(e =>
        {
            e.HasIndex(i => i.ProjectId).IsUnique();
            e.HasIndex(i => i.ShareToken).IsUnique().HasFilter("[ShareToken] IS NOT NULL");
            e.Property(i => i.TopologyJson).HasColumnType("nvarchar(max)");
            e.Property(i => i.ConfigsJson).HasColumnType("nvarchar(max)");
            e.Property(i => i.Physical3dJson).HasColumnType("nvarchar(max)");
        });
    }

    public void MapEndpoints(IEndpointRouteBuilder api)
    {
        MapNetEndpoints(api);
        api.MapHub<NetSimHub>("/hubs/net-sim");
    }
}

/// <summary>Tự động dọn các container dntu/net-sim idle quá 20 phút.</summary>
public sealed class NetSimReaper(NetSimManager sim, ILogger<NetSimReaper> log) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        while (!stoppingToken.IsCancellationRequested)
        {
            try { await sim.ReapIdleAsync(stoppingToken); }
            catch (Exception ex) { log.LogDebug(ex, "NetSimReaper sweep failed"); }
            await Task.Delay(TimeSpan.FromMinutes(1), stoppingToken);
        }
    }
}
