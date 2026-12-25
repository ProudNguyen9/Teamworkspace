using System.Collections.Concurrent;
using System.Runtime.CompilerServices;
using System.Threading.Channels;
using Microsoft.AspNetCore.SignalR;
using Microsoft.Extensions.Configuration;
using TeamWorkspace.SharedKernel;

namespace TeamWorkspace.Modules.IotLab;

public sealed record BlynkInfo(bool Configured, string Server);

public sealed class BlynkBridge(IConfiguration config, IHttpClientFactory clients, SimManager sim)
{
    // Mỗi đồ án dùng một thiết bị: không cho hai tab cùng ghi lên một Datastream.
    private readonly ConcurrentDictionary<Guid, byte> _active = new();

    private IConfigurationSection Settings(Guid projectId) => config.GetSection($"Blynk:Projects:{projectId:D}");

    public BlynkInfo Describe(Guid projectId)
    {
        var settings = Settings(projectId);
        var server = settings["Server"]?.Trim().ToLowerInvariant() ?? "blynk.cloud";
        if (!BlynkDevice.IsServer(server))
            throw ApiException.BadRequest("Máy chủ Blynk không hợp lệ. Dùng tên miền vùng trong Blynk Console, không kèm https://.");
        return new BlynkInfo(!string.IsNullOrWhiteSpace(settings["AuthToken"]), server);
    }

    public async IAsyncEnumerable<BlynkFrame> RunAsync(SimSession session, Dictionary<int, int> inputs,
        ChannelReader<Dictionary<int, double>> samples, [EnumeratorCancellation] CancellationToken ct)
    {
        var project = session.ProjectId;
        var token = Settings(project)["AuthToken"]?.Trim();
        if (string.IsNullOrEmpty(token)) throw new HubException("Đồ án chưa có Auth Token Blynk ở backend.");
        var maxGpio = session.Engine == "avr" ? 19 : 39;
        if (inputs is null || inputs.Values.Any(g => g < 0 || g > maxGpio) || inputs.Values.Distinct().Count() != inputs.Count)
            throw new HubException("Mỗi công tắc cần một chân GPIO khác nhau trên board.");

        using var http = clients.CreateClient(BlynkDevice.ClientName);
        var device = new BlynkDevice(http, Describe(project).Server, token);
        var switches = inputs.Keys.ToArray();
        var driven = new Dictionary<int, int>();
        if (!_active.TryAdd(project, 0)) throw new HubException("Một phiên khác của đồ án đang đồng bộ Blynk.");
        try
        {
            await foreach (var readings in samples.ReadAllAsync(ct))
            {
                if (readings is null) throw new HubException("Thiếu số đo từ mạch.");
                ct.ThrowIfCancellationRequested();
                var frame = await device.SyncAsync(switches, readings, ct);
                if (ct.IsCancellationRequested || session.Status != "running") yield break;
                session.LastActivity = DateTimeOffset.UtcNow;
                // GPIO là ngõ vào của firmware, không ghi đè digitalWrite. AVR nhận cùng frame ở trình duyệt.
                if (session.Engine == "qemu")
                    foreach (var (pin, gpio) in inputs)
                    {
                        var level = (int)frame.Values[pin];
                        if (driven.TryGetValue(gpio, out var old) && old == level) continue;
                        await sim.InjectPinAsync(session.Id, gpio, level, ct);
                        driven[gpio] = level;
                    }
                yield return frame;
                await Task.Delay(TimeSpan.FromSeconds(1), ct);
            }
        }
        finally
        {
            try
            {
                if (driven.Count > 0 && session.Status == "running")
                {
                    foreach (var gpio in driven.Keys)
                        await sim.InjectPinAsync(session.Id, gpio, null, session.Cts.Token);
                    await sim.PinCommandAsync(session.Id, "dump", session.Cts.Token);
                }
            }
            finally { _active.TryRemove(project, out _); }
        }
    }
}
