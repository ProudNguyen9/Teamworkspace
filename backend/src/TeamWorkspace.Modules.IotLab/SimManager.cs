using System.Collections.Concurrent;
using System.Net;
using System.Net.Sockets;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;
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
    /// <summary>"qemu" (ESP32 trong container) | "avr" (Uno chạy avr8js trên trình duyệt).</summary>
    public string Engine { get; set; } = "qemu";
    /// <summary>Cổng host map vào container:8080 -> guest:80 (web server trong firmware).</summary>
    public int HttpPort { get; set; }
    public CancellationTokenSource Cts { get; } = new();
    public DateTimeOffset LastActivity { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset CreatedAt { get; } = DateTimeOffset.UtcNow;
    public readonly SemaphoreSlim InjectLock = new(1, 1);
    public readonly SemaphoreSlim SerialLock = new(1, 1);
    /// <summary>Trạng thái chân / PWM / màn hình mới nhất — phát lại khi trình duyệt tải lại trang giữa phiên.</summary>
    public PinSnapshot Snapshot { get; } = new();
}

/// <summary>Giữ dòng mới nhất của từng chân, kênh PWM và thiết bị hiển thị trong một phiên.</summary>
public sealed class PinSnapshot
{
    private readonly Dictionary<string, (int Order, string Kind, object Payload)> _last = [];

    /// <summary>Ghi nhận một dòng từ pin socket; trả về sự kiện cần đẩy về trình duyệt, null nếu dòng không hợp lệ.</summary>
    public (string Kind, object Payload)? Accept(string line)
    {
        var p = line.Split(' ', StringSplitOptions.RemoveEmptyEntries);
        if (p.Length >= 3 && p[0] == "pin" && int.TryParse(p[1], out var n) && int.TryParse(p[2], out var v))
            return Keep("pin:" + n, 1, "pin", new { p = n, v, ts = p.Length >= 4 && long.TryParse(p[3], out var ts) ? ts : (long?)null });
        if (p.Length >= 6 && p[0] == "state")
        {
            // ảnh chụp toàn bộ mức ra → thay cho mọi mức chân đã nhớ trước đó
            lock (_last) foreach (var k in _last.Keys.Where(k => k.StartsWith("pin:", StringComparison.Ordinal)).ToList()) _last.Remove(k);
            return Keep("state", 0, "state", new { raw = line });
        }
        if (p.Length < 2) return null;
        // Sự kiện ngoại vi: pwm/disp/lcd/mtx/mtxc/ipin/in/route/dht/ir/usonic/i2cset/rfid/neo...
        object dev = new { raw = line };
        return p[0] switch
        {
            "in" or "ipin" => Keep("pin:" + p[1], 1, "dev", dev),
            "route" => Keep("route:" + p[1], 2, "dev", dev),
            "pwm" or "disp" or "lcd" or "pcd" or "tft" or "epd" => Keep(p[0] + ":" + p[1], 3, "dev", dev),
            "mtx" or "i2cset" when p.Length >= 3 => Keep($"{p[0]}:{p[1]}:{p[2]}", 3, "dev", dev),
            _ => ("dev", dev),
        };
    }

    /// <summary>Theo thứ tự trình duyệt cần: mức tổng, từng chân, đường PWM, rồi giá trị PWM và màn hình.</summary>
    public IReadOnlyList<(string Kind, object Payload)> Replay()
    {
        lock (_last) return _last.Values.OrderBy(x => x.Order).Select(x => (x.Kind, x.Payload)).ToList();
    }

    private (string, object) Keep(string key, int order, string kind, object payload)
    {
        lock (_last) _last[key] = (order, kind, payload);
        return (kind, payload);
    }
}

/// <summary>Cấu hình slave QEMU do frontend suy ra từ sơ đồ mạch.</summary>
public sealed record SimSpec(string? I2cDev0, string? I2cDev1, string? SpiDev, string? DevIn);

/// <summary>Điều phối phiên mô phỏng: build firmware trong container fwbuild,
/// chạy QEMU trong container iot-sim, bơm pin/serial về SignalR hub.</summary>
public sealed partial class SimManager(DockerCli docker, IHubContext<IotSimHub> hub, ILogger<SimManager> log) : IDisposable
{
    private readonly ConcurrentDictionary<Guid, SimSession> _sessions = new();
    private const int MaxSessions = 6;
    private const int MaxCachedImages = 24;
    public const string ImageFwbuild = "dntu/iot-fwbuild";
    public const string ImageSim = "dntu/iot-sim";

    private static readonly Regex SpecRe = new(@"^[a-zA-Z0-9._:;\-]{0,240}$", RegexOptions.Compiled);
    private static readonly Regex FileNameRe = new(@"^[\w.\-]{1,64}$", RegexOptions.Compiled);
    // Allow comma-separated Arduino library specs ("Adafruit GFX Library,Adafruit SSD1306@2.5.13") while blocking shell metacharacters.
    private static readonly Regex LibRe = new(@"^[\w .,\-@+]{1,300}$", RegexOptions.Compiled);
    private static readonly Regex FqbnRe = new(@"^[\w:.\-]{1,80}$", RegexOptions.Compiled);

    public SimSession? Get(Guid id) => _sessions.TryGetValue(id, out var s) ? s : null;
    public IEnumerable<SimSession> All => _sessions.Values;

    private Task Push(SimSession s, string kind, object payload) =>
        hub.Clients.Group("sim-" + s.Id).SendAsync("event", kind, payload);

    /// <summary>Mỗi user 1 phiên: phiên cũ của user bị dừng trước khi mở phiên mới.</summary>
    public async Task<SimSession> StartAsync(Guid ownerId, string slug, Guid projectId,
        string sketchSource, Dictionary<string, string>? files, string? fqbn, string? libs,
        SimSpec? spec, CancellationToken ct)
    {
        foreach (var old in _sessions.Values.Where(s => s.OwnerId == ownerId))
            await StopAsync(old.Id, "replaced", ct);
        if (_sessions.Count >= MaxSessions)
            throw ApiException.Conflict($"Đã đạt giới hạn {MaxSessions} phiên mô phỏng đồng thời.");

        fqbn = string.IsNullOrWhiteSpace(fqbn) ? "esp32:esp32:esp32" : fqbn.Trim();
        if (!FqbnRe.IsMatch(fqbn))
            throw ApiException.BadRequest("FQBN board không hợp lệ.");
        var avr = !fqbn.StartsWith("esp32:", StringComparison.Ordinal);
        if (libs is { Length: > 0 })
        {
            libs = string.Join(",", libs.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries));
            if (libs.Length > 0 && !LibRe.IsMatch(libs))
                throw ApiException.BadRequest("Danh sách thư viện không hợp lệ.");
        }
        ValidateSpec(spec);

        var fileSet = NormalizeFiles(sketchSource, files);

        var sid = Guid.CreateVersion7();
        var dir = Path.Combine(Path.GetTempPath(), "dntu-iot", sid.ToString("N"));
        var sketchDir = Path.Combine(dir, "sketch");
        var outDir = Path.Combine(dir, "out");
        Directory.CreateDirectory(sketchDir);
        Directory.CreateDirectory(outDir);
        foreach (var (name, content) in fileSet)
            await File.WriteAllTextAsync(Path.Combine(sketchDir, name), content, new UTF8Encoding(false), ct);

        var s = new SimSession { Id = sid, OwnerId = ownerId, ProjectId = projectId,
            WorkspaceSlug = slug, Dir = dir, Engine = avr ? "avr" : "qemu" };
        s.BuildContainer = "iotb-" + s.Id.ToString("N")[..10];
        _sessions[sid] = s;
        _ = Task.Run(() => RunSessionAsync(s, fileSet, fqbn, libs, spec), CancellationToken.None);
        return s;
    }

    private static void ValidateSpec(SimSpec? spec)
    {
        if (spec is null) return;
        foreach (var f in new[] { spec.I2cDev0, spec.I2cDev1, spec.SpiDev, spec.DevIn })
            if (f is { Length: > 0 } && !SpecRe.IsMatch(f))
                throw ApiException.BadRequest("Cấu hình ngoại vi không hợp lệ.");
    }

    /// <summary>Bộ file sketch: files map (multi-file) hoặc 1 file sketch.ino từ SketchSource.</summary>
    private static Dictionary<string, string> NormalizeFiles(string sketchSource, Dictionary<string, string>? files)
    {
        if (files is { Count: > 0 })
        {
            var set = new Dictionary<string, string>(files.Count);
            foreach (var (name, content) in files)
            {
                if (!FileNameRe.IsMatch(name) || name.Contains(".."))
                    throw ApiException.BadRequest($"Tên file không hợp lệ: {name}");
                if (content.Length > 120_000)
                    throw ApiException.BadRequest($"File {name} quá lớn.");
                set[name] = content;
            }
            if (!set.ContainsKey("sketch.ino"))
                throw ApiException.BadRequest("Bộ file phải có sketch.ino làm file chính.");
            return set;
        }
        return new Dictionary<string, string> { ["sketch.ino"] = sketchSource };
    }

    /// <summary>Cache firmware theo hash(fqbn+libs+files) — tránh build lại sketch y hệt.</summary>
    private static string CacheDir(Dictionary<string, string> fileSet, string fqbn, string? libs)
    {
        var sb = new StringBuilder(fqbn).Append('|').Append(libs ?? "");
        foreach (var (k, v) in fileSet.OrderBy(kv => kv.Key, StringComparer.Ordinal))
            sb.Append('\n').Append(k).Append('=').Append(v);
        var hash = Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(sb.ToString())))[..24].ToLowerInvariant();
        return Path.Combine(Path.GetTempPath(), "dntu-iot-cache", hash);
    }

    private async Task RunSessionAsync(SimSession s, Dictionary<string, string> fileSet,
        string fqbn, string? libs, SimSpec? spec)
    {
        var ct = s.Cts.Token;
        try
        {
            await Push(s, "status", new { s = "building", msg = "Đang kiểm tra Docker…" });
            if (!await docker.AvailableAsync(ct))
                throw ApiException.BadRequest("Docker daemon không chạy. Hãy mở Docker Desktop rồi thử lại.");
            if (!await docker.ImageExistsAsync(ImageFwbuild, ct) || !await docker.ImageExistsAsync(ImageSim, ct))
                throw ApiException.BadRequest($"Thiếu image {ImageFwbuild}/{ImageSim}. Chạy iot/run-phase0.ps1 hoặc lệnh build trong iot/README.md trước.");

            // ---- build cache: hash(fqbn+libs+files) -> tái dùng firmware ----
            var expect = s.Engine == "avr" ? "firmware.hex" : "flash_image.bin";
            var cacheDir = CacheDir(fileSet, fqbn, libs);
            var cachedBin = Path.Combine(cacheDir, expect);
            if (File.Exists(cachedBin))
            {
                File.Copy(cachedBin, Path.Combine(s.Dir, "out", expect), true);
                await Push(s, "build", new { d = "✔ Cache hit — bỏ qua biên dịch\n" });
            }
            else
            {
                // ---- build firmware trong container fwbuild ----
                await Push(s, "build", new { d = $"arduino-cli compile {fqbn}…\n" });
                var env = $"-e FQBN={fqbn}";
                if (!string.IsNullOrWhiteSpace(libs)) env += $" -e LIBS=\"{libs}\"";
                var cid = await docker.CreateAsync(s.BuildContainer!, ImageFwbuild, env, "sh /usr/local/bin/fw-build", ct);
                foreach (var (name, _) in fileSet)
                    await docker.CopyToAsync(s.BuildContainer!, Path.Combine(s.Dir, "sketch", name), $"/work/sketch/{name}", ct);
                var build = await docker.StartAttachAsync(s.BuildContainer!, ct);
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
                await docker.CopyFromAsync(s.BuildContainer!, "/out/.", Path.Combine(s.Dir, "out"), ct);
                if (!File.Exists(Path.Combine(s.Dir, "out", expect)))
                {
                    s.Status = "failed"; s.Error = $"Build xong nhưng không có {expect}.";
                    await Push(s, "status", new { s = "failed", msg = s.Error });
                    return;
                }
                Directory.CreateDirectory(cacheDir);
                File.Copy(Path.Combine(s.Dir, "out", expect), cachedBin, true);
                PruneCache();
                await Push(s, "build", new { d = $"✔ Biên dịch xong — {expect} sẵn sàng\n" });
            }

            if (s.Engine == "avr")
            {
                // Uno chạy bằng avr8js trong trình duyệt — chỉ cần firmware.hex
                s.Status = "running";
                await Push(s, "status", new { s = "running", msg = "Firmware AVR sẵn sàng — avr8js khởi động trong trình duyệt" });
                return; // giữ session sống cho tới khi Stop/reap
            }

            // ---- chạy QEMU ----
            s.ContainerName = "iots-" + s.Id.ToString("N")[..10];
            await Push(s, "status", new { s = "building", msg = "Khởi động QEMU ESP32…" });
            var opts = "-P" + BuildSpecEnv(spec);
            await docker.CreateAsync(s.ContainerName, ImageSim, opts, null, ct);
            await docker.CopyToAsync(s.ContainerName, Path.Combine(s.Dir, "out", expect), "/fw/flash_image.bin", ct);
            await docker.StartAsync(s.ContainerName, ct);
            var ports = await docker.PortsAsync(s.ContainerName, ct);
            if (!ports.TryGetValue(4321, out var pinPort) || !ports.TryGetValue(5555, out var serPort))
                throw ApiException.BadRequest("Container QEMU không mở được cổng pin/serial.");
            if (ports.TryGetValue(8080, out var httpPort))
                s.HttpPort = httpPort;

            // QEMU mất ~1s để mở socket — thử kết nối lặp
            var pinTcp = await ConnectRetryAsync(pinPort, ct) ?? throw ApiException.BadRequest("Không kết nối được cổng pin."); s.PinTcp = pinTcp;
            var serTcp = await ConnectRetryAsync(serPort, ct) ?? throw ApiException.BadRequest("Không kết nối được cổng serial."); s.SerialTcp = serTcp;
            s.PinWriter = new StreamWriter(pinTcp.GetStream(), Encoding.ASCII) { AutoFlush = true, NewLine = "\n" };
            s.SerialWriter = new StreamWriter(serTcp.GetStream(), Encoding.ASCII) { AutoFlush = true };
            // MQTT broker chạy trong container (mosquitto, cổng 1883 -> publish ngẫu nhiên)
            if (ports.TryGetValue(1883, out var mqttPort))
            {
                s.MqttPort = mqttPort;
                _ = Task.Run(() => ConnectMqttAsync(s), CancellationToken.None);
            }
            s.Status = "running";
            await Push(s, "status", new { s = "running", msg = "QEMU đang chạy", http = s.HttpPort });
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

    /// <summary>Env vars cho container sim theo SimSpec (slave I2C/SPI + devin map).</summary>
    private static string BuildSpecEnv(SimSpec? spec)
    {
        if (spec is null) return "";
        var sb = new StringBuilder();
        void env(string key, string? val)
        {
            if (!string.IsNullOrWhiteSpace(val)) sb.Append($" -e {key}=\"{val}\"");
        }
        env("I2CDEV0", spec.I2cDev0);
        env("I2CDEV1", spec.I2cDev1);
        env("SPIDEV", spec.SpiDev);
        env("DEVIN", spec.DevIn);
        return sb.ToString();
    }

    /// <summary>Giới hạn cache firmware: xoá entry cũ nhất khi vượt MaxCachedImages.</summary>
    private void PruneCache()
    {
        try
        {
            var root = Path.Combine(Path.GetTempPath(), "dntu-iot-cache");
            var dirs = Directory.GetDirectories(root);
            if (dirs.Length <= MaxCachedImages) return;
            foreach (var d in dirs.OrderBy(Directory.GetLastWriteTimeUtc).Take(dirs.Length - MaxCachedImages))
                try { Directory.Delete(d, true); } catch { }
        }
        catch { }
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
                if (s.Snapshot.Accept(line) is { } e) await Push(s, e.Kind, e.Payload);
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

    /// <summary>Đường dẫn file firmware của phiên — ưu tiên đúng artifact theo engine
    /// (avr → firmware.hex, qemu → flash_image.bin), fallback file còn lại.</summary>
    public string? FirmwarePath(SimSession s)
    {
        var names = s.Engine == "avr" ? new[] { "firmware.hex", "flash_image.bin" }
                                     : new[] { "flash_image.bin", "firmware.hex" };
        foreach (var name in names)
        {
            var p = Path.Combine(s.Dir, "out", name);
            if (File.Exists(p)) return p;
        }
        return null;
    }

    public async Task StopAsync(Guid sid, string reason, CancellationToken ct)
    {
        ct.ThrowIfCancellationRequested();
        if (!_sessions.TryRemove(sid, out var s)) return;
        s.Status = "stopped";
        try { await Push(s, "status", new { s = "stopped", msg = reason }); } catch { }
        try { s.Cts.Cancel(); } catch { }
        s.PinTcp?.Dispose(); s.SerialTcp?.Dispose();
        try { s.Mqtt?.Dispose(); } catch { }
        // Sau TryRemove, reaper không còn thấy phiên. Dọn xong cả khi tab đóng; DockerCli có timeout riêng.
        if (s.ContainerName is not null) await docker.RemoveAsync(s.ContainerName, CancellationToken.None);
        if (s.BuildContainer is not null) await docker.RemoveAsync(s.BuildContainer, CancellationToken.None);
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
