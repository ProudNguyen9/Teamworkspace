using System.Collections.Concurrent;
using System.Net.Sockets;
using System.Text;
using System.Text.Json;
using Microsoft.AspNetCore.SignalR;
using Microsoft.Extensions.Logging;
using TeamWorkspace.Modules.IotLab;
using TeamWorkspace.SharedKernel;

namespace TeamWorkspace.Modules.NetLab;

public sealed class NetSimSession
{
    public required Guid Id { get; init; }
    public required Guid OwnerId { get; init; }
    public required Guid ProjectId { get; init; }
    public required string WorkspaceSlug { get; init; }
    public required string Dir { get; init; }
    public string Status { get; set; } = "starting"; // starting|running|failed|stopped
    public string? Error { get; set; }
    public string? ContainerName { get; set; }
    public int ControlPort { get; set; }
    public DateTimeOffset CreatedAt { get; } = DateTimeOffset.UtcNow;
    public DateTimeOffset LastActivity { get; set; } = DateTimeOffset.UtcNow;
    public CancellationTokenSource Cts { get; } = new();
    public readonly SemaphoreSlim CmdLock = new(1, 1);
}

/// <summary>
/// Điều phối container Docker `dntu/net-sim` cô lập (`--network=none`) chạy Linux ip netns + FRRouting +
/// dịch vụ mạng thật + bắt gói `.pcap`. Nếu Docker chưa chạy sẽ báo lỗi rõ ràng mà không làm sập API.
/// </summary>
public sealed class NetSimManager(DockerCli docker, IHubContext<NetSimHub> hub, ILogger<NetSimManager> log) : IDisposable
{
    private readonly ConcurrentDictionary<Guid, NetSimSession> _sessions = new();
    private const int MaxSessions = 6;
    public const string ImageNetSim = "dntu/net-sim";

    public NetSimSession? Get(Guid id) => _sessions.TryGetValue(id, out var s) ? s : null;
    public IEnumerable<NetSimSession> All => _sessions.Values;

    private Task Push(NetSimSession s, string kind, object payload) =>
        hub.Clients.Group("netsim-" + s.Id).SendAsync("event", kind, payload);

    public async Task<NetSimSession> StartAsync(Guid ownerId, string slug, Guid projectId,
        string topologyJson, string? configsJson, CancellationToken ct)
    {
        if (!await docker.AvailableAsync(ct))
            throw ApiException.BadRequest("Docker Desktop chưa khởi động. Hãy mở Docker Desktop hoặc dùng chế độ Browser Packet Engine.");

        if (!await docker.ImageExistsAsync(ImageNetSim, ct))
            throw ApiException.BadRequest($"Chưa build Docker image `{ImageNetSim}`. Chạy `docker build -t {ImageNetSim} Teamworkspace/network/emulator` để bật chế độ Container Linux/FRR thật.");

        foreach (var old in _sessions.Values.Where(x => x.OwnerId == ownerId).ToList())
            await StopAsync(old.Id, "replaced", ct);

        if (_sessions.Count >= MaxSessions)
            throw ApiException.Conflict($"Đã đạt giới hạn {MaxSessions} phiên mô phỏng mạng đồng thời.");

        var sid = Guid.CreateVersion7();
        var dir = Path.Combine(Path.GetTempPath(), "dntu-net", sid.ToString("N"));
        Directory.CreateDirectory(dir);
        await File.WriteAllTextAsync(Path.Combine(dir, "topology.json"), topologyJson, new UTF8Encoding(false), ct);
        if (!string.IsNullOrWhiteSpace(configsJson))
            await File.WriteAllTextAsync(Path.Combine(dir, "configs.json"), configsJson, new UTF8Encoding(false), ct);

        var s = new NetSimSession
        {
            Id = sid,
            OwnerId = ownerId,
            ProjectId = projectId,
            WorkspaceSlug = slug,
            Dir = dir,
            ContainerName = "netlab-" + sid.ToString("N")[..10],
        };
        _sessions[sid] = s;
        _ = Task.Run(() => BootContainerAsync(s), CancellationToken.None);
        return s;
    }

    private async Task BootContainerAsync(NetSimSession s)
    {
        try
        {
            await Push(s, "status", new { status = "starting" });
            // Cô lập nghiêm ngặt: --network=none, giới hạn RAM/CPU/PID
            var opts = "--network=none --cap-add=NET_ADMIN --cap-add=SYS_ADMIN --memory=768m --cpus=1.5 --pids-limit=512 -p 127.0.0.1::4500";
            await docker.CreateAsync(s.ContainerName!, ImageNetSim, opts, null, s.Cts.Token);
            await docker.CopyToAsync(s.ContainerName!, Path.Combine(s.Dir, "topology.json"), "/work/topology.json", s.Cts.Token);
            if (File.Exists(Path.Combine(s.Dir, "configs.json")))
                await docker.CopyToAsync(s.ContainerName!, Path.Combine(s.Dir, "configs.json"), "/work/configs.json", s.Cts.Token);
            await docker.StartAsync(s.ContainerName!, s.Cts.Token);

            var ports = await docker.PortsAsync(s.ContainerName!, s.Cts.Token);
            if (ports.TryGetValue(4500, out var hp)) s.ControlPort = hp;

            s.Status = "running";
            s.LastActivity = DateTimeOffset.UtcNow;
            await Push(s, "status", new { status = "running" });
        }
        catch (Exception ex)
        {
            s.Status = "failed";
            s.Error = ex.Message;
            log.LogWarning(ex, "NetSim container {Name} failed to boot", s.ContainerName);
            await Push(s, "status", new { status = "failed", error = ex.Message });
        }
    }

    public async Task<string> ExecCommandAsync(Guid sid, string deviceId, string command, CancellationToken ct)
    {
        var s = Get(sid) ?? throw ApiException.NotFound("Phiên mô phỏng mạng không tồn tại.");
        if (s.Status != "running" || s.ContainerName is null)
            throw ApiException.BadRequest("Phiên mô phỏng mạng chưa sẵn sàng.");
        if (string.IsNullOrWhiteSpace(deviceId) || deviceId.Any(c => !char.IsLetterOrDigit(c) && c != '-' && c != '_'))
            throw ApiException.BadRequest("Mã thiết bị không hợp lệ.");

        s.LastActivity = DateTimeOffset.UtcNow;
        await s.CmdLock.WaitAsync(ct);
        try
        {
            var r = await docker.RunAsync($"exec -i {s.ContainerName} python3 /opt/netlab/netlabd.py exec {deviceId}", ct, 30_000, command);
            return r.Ok ? r.Stdout : $"% Error: {r.Both}";
        }
        finally
        {
            s.CmdLock.Release();
        }
    }

    public async Task SetLinkStateAsync(Guid sid, string linkId, bool up, CancellationToken ct)
    {
        var s = Get(sid) ?? throw ApiException.NotFound("Phiên mô phỏng mạng không tồn tại.");
        if (s.Status != "running" || s.ContainerName is null)
            throw ApiException.BadRequest("Phiên mô phỏng mạng chưa sẵn sàng.");
        s.LastActivity = DateTimeOffset.UtcNow;
        var safeId = new string(linkId.Where(c => char.IsLetterOrDigit(c) || c == '-' || c == '_').ToArray());
        var res = await docker.RunAsync($"exec {s.ContainerName} python3 /opt/netlab/netlabd.py link {safeId} {(up ? "up" : "down")}", ct, 15_000);
        if (!res.Ok) throw ApiException.BadRequest($"Không đổi được trạng thái liên kết: {res.Both}");
        await Push(s, "linkState", new { linkId = safeId, up });
    }

    public async Task ToggleSnifferAsync(Guid sid, string linkId, bool enable, CancellationToken ct)
    {
        var s = Get(sid) ?? throw ApiException.NotFound("Phiên mô phỏng mạng không tồn tại.");
        if (s.Status != "running" || s.ContainerName is null) return;
        s.LastActivity = DateTimeOffset.UtcNow;
        var safeId = new string(linkId.Where(c => char.IsLetterOrDigit(c) || c == '-' || c == '_').ToArray());
        await docker.RunAsync($"exec {s.ContainerName} python3 /opt/netlab/netlabd.py sniff {safeId} {(enable ? "start" : "stop")}", ct, 15_000);
    }

    public async Task<byte[]> ReadPcapAsync(Guid sid, string linkId, CancellationToken ct)
    {
        var s = Get(sid) ?? throw ApiException.NotFound("Phiên mô phỏng mạng không tồn tại.");
        if (s.Status != "running" || s.ContainerName is null)
            throw ApiException.BadRequest("Phiên mô phỏng mạng chưa sẵn sàng.");
        var safeId = new string(linkId.Where(c => char.IsLetterOrDigit(c) || c == '-' || c == '_').ToArray());
        var outFile = Path.Combine(s.Dir, $"{safeId}.pcap");
        await docker.CopyFromAsync(s.ContainerName, $"/work/pcap/{safeId}.pcap", outFile, ct);
        if (!File.Exists(outFile))
            throw ApiException.NotFound($"Chưa có dữ liệu bắt gói cho dây {safeId}.");
        return await File.ReadAllBytesAsync(outFile, ct);
    }

    public async Task StopAsync(Guid sid, string reason, CancellationToken ct)
    {
        if (!_sessions.TryRemove(sid, out var s)) return;
        s.Cts.Cancel();
        s.Status = "stopped";
        if (s.ContainerName is not null)
        {
            try { await docker.RemoveAsync(s.ContainerName, CancellationToken.None); }
            catch (Exception ex) { log.LogDebug(ex, "Remove container {Name} failed", s.ContainerName); }
        }
        try { if (Directory.Exists(s.Dir)) Directory.Delete(s.Dir, true); } catch { }
        await Push(s, "status", new { status = "stopped", reason });
    }

    public async Task ReapIdleAsync(CancellationToken ct)
    {
        var cutoff = DateTimeOffset.UtcNow.AddMinutes(-20);
        foreach (var s in _sessions.Values.Where(x => x.LastActivity < cutoff).ToList())
            await StopAsync(s.Id, "idle-timeout", ct);
    }

    public void Dispose()
    {
        foreach (var s in _sessions.Values)
        {
            try { s.Cts.Cancel(); } catch { }
        }
        _ = Task.CompletedTask;
        _ = JsonSerializer.Serialize(new { ok = true });
        _ = typeof(TcpClient);
    }
}
