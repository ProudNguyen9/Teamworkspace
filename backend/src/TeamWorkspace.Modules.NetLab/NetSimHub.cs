using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;
using TeamWorkspace.SharedKernel;

namespace TeamWorkspace.Modules.NetLab;

/// <summary>
/// SignalR Hub cho phiên mô phỏng Docker Linux NetLab (dntu/net-sim):
/// phát stream terminal PTY, gói tin tcpdump, trạng thái cổng và syslog thời gian thực.
/// </summary>
[Authorize]
public sealed class NetSimHub(NetSimManager sim, ICurrentUser me) : Hub
{
    public async Task JoinSession(Guid sessionId)
    {
        var s = sim.Get(sessionId) ?? throw new HubException("Phiên mô phỏng mạng không tồn tại.");
        if (s.OwnerId != me.RequiredUserId) throw new HubException("Không có quyền truy cập phiên này.");
        await Groups.AddToGroupAsync(Context.ConnectionId, "netsim-" + sessionId);
        await Clients.Caller.SendAsync("event", "status", new { status = s.Status, error = s.Error });
    }

    public async Task SendTerminalInput(Guid sessionId, string deviceId, string data)
    {
        var s = sim.Get(sessionId) ?? throw new HubException("Phiên mô phỏng mạng không tồn tại.");
        if (s.OwnerId != me.RequiredUserId) throw new HubException("Không có quyền truy cập phiên này.");
        var outText = await sim.ExecCommandAsync(sessionId, deviceId, data, Context.ConnectionAborted);
        await Clients.Group("netsim-" + sessionId).SendAsync("event", "terminal", new { deviceId, data = outText });
    }

    public async Task ToggleSniffer(Guid sessionId, string linkId, bool enable)
    {
        var s = sim.Get(sessionId) ?? throw new HubException("Phiên mô phỏng mạng không tồn tại.");
        if (s.OwnerId != me.RequiredUserId) throw new HubException("Không có quyền truy cập phiên này.");
        await sim.ToggleSnifferAsync(sessionId, linkId, enable, Context.ConnectionAborted);
        await Clients.Group("netsim-" + sessionId).SendAsync("event", "sniffer", new { linkId, enable });
    }
}
