using System.Collections.Concurrent;
using System.Net.Sockets;
using System.Text;
using Microsoft.AspNetCore.SignalR;
using Microsoft.Extensions.Logging;
using TeamWorkspace.SharedKernel;

namespace TeamWorkspace.Modules.IotLab;

public sealed class SimSession
{
    public required Guid Id { get; init; }
    public required Guid OwnerId { get; init; }
    public required Guid ProjectId { get; init; }
    public required string WorkspaceSlug { get; init; }
    public required string Dir { get; init; }
    public string Status { get; set; } = "building"; // building|running|failed|stopped
    public string? Error { get; set; }
    public string? ContainerName { get; set; }
    public string? BuildContainer { get; set; }
    public TcpClient? PinTcp { get; set; }
    public TcpClient? SerialTcp { get; set; }
    public StreamWriter? PinWriter { get; set; }
    public StreamWriter? SerialWriter { get; set; }
    public MQTTnet.IMqttClient? Mqtt { get; set; }
    public int MqttPort { get; set; }
    public CancellationTokenSource Cts { get; } = new();
    public DateTimeOffset LastActivity { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset CreatedAt { get; } = DateTimeOffset.UtcNow;
    public readonly SemaphoreSlim InjectLock = new(1, 1);
    public readonly SemaphoreSlim SerialLock = new(1, 1);
}

/// <summary>Điều phối phiên mô phỏng: build firmware trong container fwbuild,
/// chạy QEMU trong container iot-sim, bơm pin/serial về SignalR hub.</summary>
public sealed partial class SimManager(DockerCli docker, IHubContext<IotSimHub> hub, ILogger<SimManager> log) : IDisposable
{
    private readonly ConcurrentDictionary<Guid, SimSession> _sessions = new();
    private const int MaxSessions = 6;
    public const string ImageFwbuild = "dntu/iot-fwbuild";
    public const string ImageSim = "dntu/iot-sim";

    public SimSession? Get(Guid id) => _sessions.TryGetValue(id, out var s) ? s : null;
    public IEnumerable<SimSession> All => _sessions.Values;

    private Task Push(SimSession s, string kind, object payload) =>
        hub.Clients.Group("sim-" + s.Id).SendAsync("event", kind, payload);

    /// <summary>Mỗi user 1 phiên: phiên cũ của user bị dừng trước khi mở phiên mới.</summary>
    public async Task<SimSession> StartAsync(Guid ownerId, string slug, Guid projectId, string sketchSource, CancellationToken ct)
    {
        foreach (var old in _sessions.Values.Where(s => s.OwnerId == ownerId))
            await StopAsync(old.Id, "replaced", ct);
        if (_sessions.Count >= MaxSessions)
            throw ApiException.Conflict($"Đã đạt giới hạn {MaxSessions} phiên mô phỏng đồng thời.");

        var sid = Guid.CreateVersion7();
        var dir = Path.Combine(Path.GetTempPath(), "dntu-iot", sid.ToString("N"));
        var sketchDir = Path.Combine(dir, "sketch");
        var outDir = Path.Combine(dir, "out");
        Directory.CreateDirectory(sketchDir);
        Directory.CreateDirectory(outDir);
        await File.WriteAllTextAsync(Path.Combine(sketchDir, "sketch.ino"), sketchSource, new UTF8Encoding(false), ct);

        var s = new SimSession { Id = sid, OwnerId = ownerId, ProjectId = projectId, WorkspaceSlug = slug, Dir = dir };
        _sessions[sid] = s;
        _ = Task.Run(() => RunSessionAsync(s), CancellationToken.None);
        return s;
    }

    private async Task RunSessionAsync(SimSession s)
    {
        var ct = s.Cts.Token;
        try
        {
            await Push(s, "status", new { s = "building", msg = "Đang kiểm tra Docker…" });
            if (!await docker.AvailableAsync(ct))
                throw ApiException.BadRequest("Docker daemon không chạy. Hãy mở Docker Desktop rồi thử lại.");
            if (!await docker.ImageExistsAsync(ImageFwbuild, ct) || !await docker.ImageExistsAsync(ImageSim, ct))
                throw ApiException.BadRequest($"Thiếu image {ImageFwbuild}/{ImageSim}. Chạy iot/run-phase0.ps1 hoặc lệnh build trong iot/README.md trước.");

            // ---- build firmware trong container fwbuild ----
            s.BuildContainer = "iotb-" + s.Id.ToString("N")[..10];
            await Push(s, "build", new { d = "arduino-cli compile esp32:esp32:esp32…\n" });
            var cid = await docker.CreateAsync(s.BuildContainer, ImageFwbuild, "", "sh /usr/local/bin/fw-build", ct);
            await docker.CopyToAsync(s.BuildContainer, Path.Combine(s.Dir, "sketch", "sketch.ino"), "/work/sketch/sketch.ino", ct);
            var build = await docker.StartAttachAsync(s.BuildContainer, ct);
            foreach (var line in build.Both.Split('\n', StringSplitOptions.RemoveEmptyEntries))
                await Push(s, "build", new { d = line + "\n" });
            if (!build.Ok)
            {
                s.Status = "failed";
                s.Error = "Biên dịch thất bại — xem log.";
                await Push(s, "status", new { s = "failed", msg = s.Error });
                return;
            }
            // không kết thúc path bằng '\' — docker cp trên Windows sẽ escape dấu nháy đóng
            await docker.CopyFromAsync(s.BuildContainer, "/out/.", Path.Combine(s.Dir, "out"), ct);
            if (!File.Exists(Path.Combine(s.Dir, "out", "flash_image.bin")))
            {
                s.Status = "failed"; s.Error = "Build xong nhưng không có flash_image.bin.";
                await Push(s, "status", new { s = "failed", msg = s.Error });
                return;
            }
            await Push(s, "build", new { d = "✔ Biên dịch xong — flash_image.bin sẵn sàng\n" });

            // ---- chạy QEMU ----
            s.ContainerName = "iots-" + s.Id.ToString("N")[..10];
            await Push(s, "status", new { s = "building", msg = "Khởi động QEMU ESP32…" });
            await docker.CreateAsync(s.ContainerName, ImageSim, "-P", null, ct);
            await docker.CopyToAsync(s.ContainerName, Path.Combine(s.Dir, "out", "flash_image.bin"), "/fw/flash_image.bin", ct);
            await docker.StartAsync(s.ContainerName, ct);
            var ports = await docker.PortsAsync(s.ContainerName, ct);
            if (!ports.TryGetValue(4321, out var pinPort) || !ports.TryGetValue(5555, out var serPort))
                throw ApiException.BadRequest("Container QEMU không mở được cổng pin/serial.");

            // QEMU mất ~1s để mở socket — thử kết nối lặp
            s.PinTcp = await ConnectRetryAsync(pinPort, ct);
            s.SerialTcp = await ConnectRetryAsync(serPort, ct);
            s.PinWriter = new StreamWriter(s.PinTcp.GetStream(), Encoding.ASCII) { AutoFlush = true, NewLine = "\n" };
            s.SerialWriter = new StreamWriter(s.SerialTcp.GetStream(), Encoding.ASCII) { AutoFlush = true };
            // MQTT broker chạy trong container (mosquitto, cổng 1883 -> publish ngẫu nhiên)
            if (ports.TryGetValue(1883, out var mqttPort))
            {
                s.MqttPort = mqttPort;
                _ = Task.Run(() => ConnectMqttAsync(s), CancellationToken.None);
            }
            s.Status = "running";
            await Push(s, "status", new { s = "running", msg = "QEMU đang chạy" });
            _ = Task.Run(() => PumpSerialAsync(s), CancellationToken.None);
            await PumpPinsAsync(s); // chặn tới khi socket đóng → QEMU đã thoát
            s.Status = "stopped";
            try { await Push(s, "status", new { s = "stopped", msg = "QEMU ngắt kết nối" }); } catch { }
        }
        catch (Exception ex) when (ex is not ApiException)
        {
            log.LogWarning(ex, "Sim session {Id} failed", s.Id);
            s.Status = "failed"; s.Error = ex.Message;
            try { await Push(s, "status", new { s = "failed", msg = ex.Message }); } catch { }
        }
        catch (ApiException ex)
        {
            log.LogWarning("Sim session {Id} api-error: {Msg}", s.Id, ex.Message);
            s.Status = "failed"; s.Error = ex.Message;
            try { await Push(s, "status", new { s = "failed", msg = ex.Message }); } catch { }
        }
        finally { await CleanupAsync(s); }
    }

    private async Task<TcpClient?> ConnectRetryAsync(int port, CancellationToken ct)
    {
        for (var i = 0; i < 30; i++)
        {
            try
            {
                var t = new TcpClient { NoDelay = true };
                await t.ConnectAsync("127.0.0.1", port, ct);
                return t;
            }
            catch { await Task.Delay(500, ct); }
        }
        throw ApiException.BadRequest($"Không kết nối được QEMU qua cổng {port}.");
    }

    private async Task PumpPinsAsync(SimSession s)
    {
        var ct = s.Cts.Token;
        try
        {
            var reader = new StreamReader(s.PinTcp!.GetStream(), Encoding.ASCII);
            while (await reader.ReadLineAsync(ct) is { } line)
            {
                var p = line.Split(' ', StringSplitOptions.RemoveEmptyEntries);
                if (p.Length >= 3 && p[0] == "pin" && int.TryParse(p[1], out var n) && int.TryParse(p[2], out var v))
                    await Push(s, "pin", new { p = n, v });
                else if (p.Length >= 6 && p[0] == "state")
                    await Push(s, "state", new { raw = line });
            }
        }
        catch { }
    }

    /// <summary>MQTT bridge: subscribe '#' trên broker của container, đẩy message
    /// vào hub (event 'mqtt' {t,p,r}) để dashboard/console hiển thị.</summary>
    private async Task ConnectMqttAsync(SimSession s)
    {
        try
        {
            for (var i = 0; i < 20 && !s.Cts.IsCancellationRequested; i++)
            {
                try
                {
                    var client = new MQTTnet.MqttClientFactory().CreateMqttClient();
                    var opts = new MQTTnet.MqttClientOptionsBuilder()
                        .WithClientId("dntu-ui-" + s.Id.ToString("N")[..8])
                        .WithTcpServer("127.0.0.1", s.MqttPort)
                        .Build();
                    var res = await client.ConnectAsync(opts, s.Cts.Token);
                    if (!res.ResultCode.Equals(MQTTnet.MqttClientConnectResultCode.Success)) throw new InvalidOperationException("mqtt connect " + res.ResultCode);
                    client.ApplicationMessageReceivedAsync += async e =>
                    {
                        var payload = e.ApplicationMessage.Payload.Length > 0 ? Encoding.UTF8.GetString(e.ApplicationMessage.Payload) : "";
                        await Push(s, "mqtt", new { t = e.ApplicationMessage.Topic, p = payload, r = e.ApplicationMessage.Retain });
                    };
                    await client.SubscribeAsync(new MQTTnet.MqttClientSubscribeOptionsBuilder().WithTopicFilter("#").Build(), s.Cts.Token);
                    s.Mqtt = client;
                    await Push(s, "status", new { s = "running", msg = "MQTT broker sẵn sàng (10.0.2.2:1883)" });
                    return;
                }
                catch { await Task.Delay(700, CancellationToken.None); }
            }
        }
        catch (Exception ex) { log.LogDebug(ex, "mqtt bridge {Id} failed", s.Id); }
    }

    /// <summary>Publish message vào broker của phiên (dashboard switch/publisher).</summary>
    public async Task PublishMqttAsync(Guid sid, string topic, string payload, bool retain, CancellationToken ct)
    {
        var s = Get(sid) ?? throw ApiException.NotFound("Phiên mô phỏng không tồn tại hoặc đã đóng.");
        if (s.Mqtt is not { IsConnected: true }) throw ApiException.BadRequest("MQTT broker của phiên chưa sẵn sàng.");
        if (string.IsNullOrWhiteSpace(topic) || topic.Length > 200 || payload.Length > 4096)
            throw ApiException.BadRequest("Topic/payload MQTT không hợp lệ.");
        s.LastActivity = DateTimeOffset.UtcNow;
        var msg = new MQTTnet.MqttApplicationMessageBuilder()
            .WithTopic(topic).WithPayload(payload).WithRetainFlag(retain).Build();
        await s.Mqtt.PublishAsync(msg, ct);
        await Push(s, "mqtt", new { t = topic, p = payload, r = retain });
    }

    private async Task PumpSerialAsync(SimSession s)
    {
        var ct = s.Cts.Token;
        var buf = new byte[2048];
        try
        {
            var stream = s.SerialTcp!.GetStream();
            int n;
            while ((n = await stream.ReadAsync(buf, ct)) > 0)
                await Push(s, "serial", new { d = Encoding.UTF8.GetString(buf, 0, n) });
        }
        catch { }
    }

    public async Task InjectPinAsync(Guid sid, int pin, int? level, CancellationToken ct)
    {
        var s = Get(sid) ?? throw ApiException.NotFound("Phiên mô phỏng không tồn tại hoặc đã đóng.");
        if (s.PinWriter is null) throw ApiException.BadRequest("QEMU chưa sẵn sàng nhận lệnh pin.");
        s.LastActivity = DateTimeOffset.UtcNow;
        await s.InjectLock.WaitAsync(ct);
        try { await s.PinWriter.WriteLineAsync(level is null ? $"rel {pin}" : $"set {pin} {level}"); }
        finally { s.InjectLock.Release(); }
    }

    /// <summary>Lệnh text thô tới pin socket (vd: "usonic 5 18 3480"). Chỉ cho phép
    /// lệnh đọc/cấu hình, không ký tự điều khiển.</summary>
    public async Task PinCommandAsync(Guid sid, string command, CancellationToken ct)
    {
        var s = Get(sid) ?? throw ApiException.NotFound("Phiên mô phỏng không tồn tại hoặc đã đóng.");
        if (s.PinWriter is null) throw ApiException.BadRequest("QEMU chưa sẵn sàng nhận lệnh pin.");
        if (string.IsNullOrWhiteSpace(command) || command.Length > 80 ||
            command.Any(c => c < 32 || c == 127))
            throw ApiException.BadRequest("Lệnh pin không hợp lệ.");
        s.LastActivity = DateTimeOffset.UtcNow;
        await s.InjectLock.WaitAsync(ct);
        try { await s.PinWriter.WriteLineAsync(command); }
        finally { s.InjectLock.Release(); }
    }

    public async Task WriteSerialAsync(Guid sid, string data, CancellationToken ct)
    {
        var s = Get(sid) ?? throw ApiException.NotFound("Phiên mô phỏng không tồn tại hoặc đã đóng.");
        if (s.SerialWriter is null) throw ApiException.BadRequest("QEMU chưa sẵn sàng nhận dữ liệu serial.");
        s.LastActivity = DateTimeOffset.UtcNow;
        await s.SerialLock.WaitAsync(ct);
        try { await s.SerialWriter.WriteAsync(data); }
        finally { s.SerialLock.Release(); }
    }

    public async Task StopAsync(Guid sid, string reason, CancellationToken ct)
    {
        if (!_sessions.TryRemove(sid, out var s)) return;
        s.Status = "stopped";
        try { await Push(s, "status", new { s = "stopped", msg = reason }); } catch { }
        try { s.Cts.Cancel(); } catch { }
        s.PinTcp?.Dispose(); s.SerialTcp?.Dispose();
        try { s.Mqtt?.Dispose(); } catch { }
        if (s.ContainerName is not null) await docker.RemoveAsync(s.ContainerName, ct);
        if (s.BuildContainer is not null) await docker.RemoveAsync(s.BuildContainer, ct);
        try { Directory.Delete(s.Dir, true); } catch { }
    }

    private async Task CleanupAsync(SimSession s)
    {
        // chỉ dọn container build ngay; container sim giữ tới khi Stop/timeout
        if (s.BuildContainer is not null) { await docker.RemoveAsync(s.BuildContainer, s.Cts.Token.IsCancellationRequested ? CancellationToken.None : s.Cts.Token); s.BuildContainer = null; }
        if (s.Status != "running")
            await StopAsync(s.Id, s.Error ?? "kết thúc", CancellationToken.None);
    }

    /// <summary>Reaper — dừng phiên idle quá 15 phút.</summary>
    public async Task ReapIdleAsync(CancellationToken ct)
    {
        var cutoff = DateTimeOffset.UtcNow - TimeSpan.FromMinutes(15);
        foreach (var s in _sessions.Values.Where(x => x.LastActivity < cutoff || x.CreatedAt < DateTimeOffset.UtcNow - TimeSpan.FromHours(2)))
            await StopAsync(s.Id, "hết thời gian phiên", ct);
    }

    public void Dispose()
    {
        foreach (var s in _sessions.Keys.ToList())
            _ = StopAsync(s, "server dừng", CancellationToken.None);
    }
}
