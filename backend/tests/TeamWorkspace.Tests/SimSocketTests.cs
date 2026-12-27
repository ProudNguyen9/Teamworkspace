using System.Net;
using System.Net.Sockets;
using System.Text;
using TeamWorkspace.Modules.IotLab;
using TeamWorkspace.SharedKernel;

namespace TeamWorkspace.Tests;

public class SimSocketTests
{
    [Fact]
    public async Task Retries_while_docker_proxy_accepts_then_closes()
    {
        using var listener = Listen(out var port);
        var accepted = 0;
        var server = Task.Run(async () =>
        {
            for (var i = 0; i < 3; i++) { (await listener.AcceptTcpClientAsync()).Dispose(); accepted++; }
            var live = await listener.AcceptTcpClientAsync(); accepted++;
            await live.GetStream().WriteAsync(Encoding.ASCII.GetBytes("pin 2 1\n"));
            return live;
        });

        using var client = await SimSocket.ConnectReadyAsync(port, CancellationToken.None);
        using var peer = await server;

        Assert.Equal(4, accepted);
        // dữ liệu tới trong lúc chờ phải còn nguyên cho bên đọc
        Assert.Equal("pin 2 1", await new StreamReader(client.GetStream()).ReadLineAsync());
    }

    [Fact]
    public async Task Keeps_a_silent_but_open_connection()
    {
        using var listener = Listen(out var port);
        var server = listener.AcceptTcpClientAsync();
        using var client = await SimSocket.ConnectReadyAsync(port, CancellationToken.None);
        using var peer = await server;
        Assert.True(client.Connected);
        Assert.False(listener.Pending());
    }

    [Fact]
    public async Task Gives_up_after_the_timeout()
    {
        using var listener = Listen(out var port);
        _ = Task.Run(async () => { while (true) (await listener.AcceptTcpClientAsync()).Dispose(); });
        await Assert.ThrowsAsync<ApiException>(() =>
            SimSocket.ConnectReadyAsync(port, CancellationToken.None, TimeSpan.FromSeconds(1)));
    }

    private static TcpListener Listen(out int port)
    {
        var l = new TcpListener(IPAddress.Loopback, 0);
        l.Start();
        port = ((IPEndPoint)l.LocalEndpoint).Port;
        return l;
    }
}
