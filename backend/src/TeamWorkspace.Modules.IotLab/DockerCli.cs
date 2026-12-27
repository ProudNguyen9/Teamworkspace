using System.Diagnostics;
using Microsoft.Extensions.Logging;
using TeamWorkspace.SharedKernel;

namespace TeamWorkspace.Modules.IotLab;

/// <summary>Bọc CLI `docker` — không thêm dependency; mọi thao tác qua tiến trình.</summary>
public sealed class DockerCli(ILogger<DockerCli> log)
{
    public sealed record Result(int Code, string Stdout, string Stderr)
    {
        public bool Ok => Code == 0;
        public string Both => (Stdout + "\n" + Stderr).Trim();
    }

    public async Task<Result> RunAsync(string arguments, CancellationToken ct, int timeoutMs = 120_000, string? stdin = null)
    {
        var psi = new ProcessStartInfo("docker", arguments)
        {
            RedirectStandardOutput = true,
            RedirectStandardError = true,
            RedirectStandardInput = stdin is not null,
            UseShellExecute = false,
        };
        using var p = Process.Start(psi) ?? throw new InvalidOperationException("Không chạy được lệnh docker.");
        if (stdin is not null)
        {
            await p.StandardInput.WriteAsync(stdin);
            p.StandardInput.Close();
        }
        var outT = p.StandardOutput.ReadToEndAsync(ct);
        var errT = p.StandardError.ReadToEndAsync(ct);
        using var cts = CancellationTokenSource.CreateLinkedTokenSource(ct);
        cts.CancelAfter(timeoutMs);
        try { await p.WaitForExitAsync(cts.Token); }
        catch (OperationCanceledException)
        {
            try { p.Kill(true); } catch { }
            throw new TimeoutException($"docker {arguments.Split(' ')[0]} quá {timeoutMs}ms");
        }
        var r = new Result(p.ExitCode, await outT, await errT);
        if (!r.Ok) log.LogDebug("docker {Args} -> {Code}: {Err}", arguments, r.Code, r.Stderr.Trim());
        return r;
    }

    public async Task<bool> ImageExistsAsync(string image, CancellationToken ct) =>
        (await RunAsync($"image inspect --format {{{{.Id}}}} {image}", ct, 45_000)).Ok;

    /// <summary>Tạo container (chưa start): dùng cho luồng create → cp file vào → start.
    /// options đặt trước image (-P, --env...), command đặt sau image.</summary>
    public async Task<string> CreateAsync(string name, string image, string options, string? command, CancellationToken ct)
    {
        var r = await RunAsync($"create --name {name} {options} {image} {command}", ct);
        if (!r.Ok) throw ApiException.BadRequest($"Không tạo được container: {r.Stderr.Trim()}");
        return r.Stdout.Trim();
    }

    public async Task CopyToAsync(string container, string hostFile, string containerPath, CancellationToken ct)
    {
        var r = await RunAsync($"cp \"{hostFile}\" {container}:{containerPath}", ct);
        if (!r.Ok) throw ApiException.BadRequest($"Không copy được file vào container: {r.Stderr.Trim()}");
    }

    public async Task CopyFromAsync(string container, string containerPath, string hostDir, CancellationToken ct)
    {
        var r = await RunAsync($"cp {container}:{containerPath} \"{hostDir}\"", ct);
        if (!r.Ok) throw ApiException.BadRequest($"Không lấy được file từ container: {r.Stderr.Trim()}");
    }

    public async Task StartAsync(string name, CancellationToken ct)
    {
        var r = await RunAsync($"start {name}", ct);
        if (!r.Ok) throw ApiException.BadRequest($"Không khởi động được container: {r.Stderr.Trim()}");
    }

    /// <summary>Start -a: chạy tới khi container thoát, trả stdout+stderr (dùng cho container build).</summary>
    public Task<Result> StartAttachAsync(string name, CancellationToken ct, int timeoutMs = 300_000) =>
        RunAsync($"start -a {name}", ct, timeoutMs);

    /// <summary>Map cổng: trả dict containerPort -> hostPort (TCP).</summary>
    public async Task<Dictionary<int, int>> PortsAsync(string name, CancellationToken ct)
    {
        var r = await RunAsync($"port {name}", ct);
        var map = new Dictionary<int, int>();
        if (!r.Ok) return map;
        foreach (var line in r.Stdout.Split('\n', StringSplitOptions.RemoveEmptyEntries))
        {
            // "4321/tcp -> 0.0.0.0:54321" hoặc "4321/tcp -> [::]:54321"
            var l = line.Trim();
            var arrow = l.IndexOf("->", StringComparison.Ordinal);
            var colon = l.LastIndexOf(':');
            if (arrow < 0 || colon < 0) continue;
            var cport = int.TryParse(l[..l.IndexOf('/')], out var cp) ? cp : -1;
            var hport = int.TryParse(l[(colon + 1)..], out var hp) ? hp : -1;
            if (cport > 0 && hport > 0) map[cport] = hport;
        }
        return map;
    }

    public Task RemoveAsync(string name, CancellationToken ct) =>
        RunAsync($"rm -f {name}", ct, 60_000);

    /// <summary>Kiểm tra docker daemon sống.</summary>
    public async Task<bool> AvailableAsync(CancellationToken ct)
    {
        try { return (await RunAsync("version --format {{.Server.Version}}", ct, 30_000)).Ok; }
        catch { return false; }
    }
}
