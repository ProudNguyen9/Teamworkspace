using System.Runtime.CompilerServices;
using System.Security.Claims;
using System.Threading.Channels;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.SignalR;
using TeamWorkspace.Modules.Work;
using TeamWorkspace.SharedKernel;

namespace TeamWorkspace.Modules.IotLab;

/// <summary>Hub phiên mô phỏng — client join group "sim-{sessionId}" để nhận pin/serial/build events.</summary>
[Authorize]
public sealed class IotSimHub(SimManager sim) : Hub
{
    private Guid? UserId => Guid.TryParse(Context.User?.FindFirst("sub")?.Value ?? Context.User?.FindFirst(ClaimTypes.NameIdentifier)?.Value, out var id) ? id : null;

    public async Task<bool> JoinSession(string sessionId)
    {
        if (!Guid.TryParse(sessionId, out var sid)) return false;
        var s = sim.Get(sid);
        if (s is null || s.OwnerId != UserId) return false;
        await Groups.AddToGroupAsync(Context.ConnectionId, "sim-" + sid);
        await Clients.Caller.SendAsync("event", "status", new { s = s.Status, msg = s.Error });
        // vào lại giữa phiên (F5, mở tab khác) → trả đủ mức chân đứng yên và PWM, không phải chờ chân đổi mức
        foreach (var (kind, payload) in s.Snapshot.Replay())
            await Clients.Caller.SendAsync("event", kind, payload);
        return true;
    }

    public Task LeaveSession(string sessionId) =>
        Groups.RemoveFromGroupAsync(Context.ConnectionId, "sim-" + sessionId);

    public async IAsyncEnumerable<BlynkFrame> WatchBlynk(Guid sessionId, Guid projectId, Dictionary<int, int> inputs,
        ChannelReader<Dictionary<int, double>> samples, [FromServices] BlynkBridge bridge,
        [FromServices] TwDbContext db, [EnumeratorCancellation] CancellationToken ct)
    {
        var s = sim.Get(sessionId);
        if (s is null || s.OwnerId != UserId || s.ProjectId != projectId || s.Status != "running")
            throw new HubException("Cần một phiên mô phỏng đang chạy của bạn.");
        using var stop = CancellationTokenSource.CreateLinkedTokenSource(ct, Context.ConnectionAborted, s.Cts.Token);
        try
        {
            await ProjectAccess.RequireWriteAsync(db, s.WorkspaceSlug, s.ProjectId, s.OwnerId, stop.Token);
        }
        catch (OperationCanceledException) when (stop.IsCancellationRequested) { yield break; }
        catch (ApiException) { throw new HubException("Bạn không có quyền điều khiển mạch của đồ án này."); }

        // Dừng mô phỏng hủy token của phiên, không phải token của SignalR. Kết thúc stream bình thường.
        await using var frames = bridge.RunAsync(s, inputs, samples, stop.Token).GetAsyncEnumerator();
        while (!stop.IsCancellationRequested)
        {
            try
            {
                if (!await frames.MoveNextAsync()) break;
            }
            catch (OperationCanceledException) when (stop.IsCancellationRequested) { break; }
            yield return frames.Current;
        }
    }

    /// <summary>Inject mức chân GPIO (nút bấm/keypad/cảm biến số). level=null → trả về pull-up.</summary>
    public async Task SetPin(string sessionId, int pin, int? level)
    {
        if (!Guid.TryParse(sessionId, out var sid)) return;
        var s = sim.Get(sid);
        if (s is null || s.OwnerId != UserId) return;
        await sim.InjectPinAsync(sid, pin, level, Context.ConnectionAborted);
    }

    /// <summary>Lệnh cấu hình pin socket (vd: "usonic 5 18 3480"). Chỉ cho phép tiền tố an toàn.</summary>
    public async Task PinCommand(string sessionId, string command)
    {
        if (!Guid.TryParse(sessionId, out var sid)) return;
        var s = sim.Get(sid);
        if (s is null || s.OwnerId != UserId) return;
        // Whitelist lệnh cấu hình/inject an toàn (không file, không shell).
        var ok = command == "dump" || command == "usonic off"
            || command.StartsWith("usonic ", StringComparison.Ordinal)
            || command.StartsWith("ir ", StringComparison.Ordinal)
            || command.StartsWith("set ", StringComparison.Ordinal)
            || command.StartsWith("rel ", StringComparison.Ordinal)
            || command.StartsWith("dht ", StringComparison.Ordinal)
            || command.StartsWith("adc ", StringComparison.Ordinal)
            || command.StartsWith("i2cset ", StringComparison.Ordinal)
            || command.StartsWith("rfid ", StringComparison.Ordinal)
            || command.StartsWith("ds18 ", StringComparison.Ordinal)
            || command.StartsWith("hx711 ", StringComparison.Ordinal)
            || command.StartsWith("ds1302 ", StringComparison.Ordinal)
            || command.StartsWith("gps ", StringComparison.Ordinal)
            || command.StartsWith("hc05 ", StringComparison.Ordinal);
        if (!ok) return;
        await sim.PinCommandAsync(sid, command, Context.ConnectionAborted);
    }

    /// <summary>Publish MQTT vào broker của phiên (dashboard publish).</summary>
    public async Task PublishMqtt(string sessionId, string topic, string payload, bool retain)
    {
        if (!Guid.TryParse(sessionId, out var sid)) return;
        var s = sim.Get(sid);
        if (s is null || s.OwnerId != UserId) return;
        await sim.PublishMqttAsync(sid, topic, payload, retain, Context.ConnectionAborted);
    }

    /// <summary>Ghi bytes vào UART0 của firmware.</summary>
    public async Task WriteSerial(string sessionId, string data)
    {
        if (!Guid.TryParse(sessionId, out var sid)) return;
        var s = sim.Get(sid);
        if (s is null || s.OwnerId != UserId || data.Length > 4096) return;
        await sim.WriteSerialAsync(sid, data, Context.ConnectionAborted);
    }
}
