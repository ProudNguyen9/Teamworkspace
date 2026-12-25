using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using TeamWorkspace.SharedKernel;

namespace TeamWorkspace.Modules.IotLab;

public sealed partial class IotLabModule : IModule
{
    public string Name => "IotLab";

    public void ConfigureServices(IServiceCollection services, IConfiguration config)
    {
        services.AddSingleton<DockerCli>();
        services.AddSingleton<SimManager>();
        services.AddSingleton<BlynkBridge>();
        // Blynk yêu cầu token trong query string: không ghi URL vào log, không tự chuyển hướng.
        services.AddHttpClient(BlynkDevice.ClientName, c =>
        {
            c.Timeout = TimeSpan.FromSeconds(6);
            c.MaxResponseContentBufferSize = 64 * 1024;
        }).RemoveAllLoggers().ConfigurePrimaryHttpMessageHandler(() => new SocketsHttpHandler
        {
            AllowAutoRedirect = false,
            UseCookies = false,
        });
        services.AddHostedService<SimReaper>();
    }

    public void ConfigureModel(ModelBuilder model)
    {
        model.Entity<IotProject>(e =>
        {
            e.HasIndex(i => i.ProjectId).IsUnique();
            e.HasIndex(i => i.ShareToken).IsUnique().HasFilter("[ShareToken] IS NOT NULL");
            e.Property(i => i.SketchSource).HasColumnType("nvarchar(max)");
            e.Property(i => i.SketchFilesJson).HasColumnType("nvarchar(max)");
        });
    }

    public void MapEndpoints(IEndpointRouteBuilder api)
    {
        MapIotEndpoints(api);
        api.MapHub<IotSimHub>("/hubs/iot-sim");
    }
}

/// <summary>Dọn phiên QEMU idle quá lâu — chạy mỗi phút.</summary>
public sealed class SimReaper(SimManager sim, ILogger<SimReaper> log) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        while (!stoppingToken.IsCancellationRequested)
        {
            try { await sim.ReapIdleAsync(stoppingToken); }
            catch (Exception ex) { log.LogDebug(ex, "SimReaper sweep failed"); }
            await Task.Delay(TimeSpan.FromMinutes(1), stoppingToken);
        }
    }
}
