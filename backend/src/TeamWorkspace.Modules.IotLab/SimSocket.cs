using System.Diagnostics;
using System.Net.Sockets;
using TeamWorkspace.SharedKernel;

namespace TeamWorkspace.Modules.IotLab;

/// <summary>Kết nối tới cổng TCP mà container mô phỏng publish ra máy host.</summary>
public static class SimSocket
{
    private static readonly TimeSpan DefaultTimeout = TimeSpan.FromSeconds(20);
    /// <summary>Kết nối phải sống qua khoảng này mới coi là đã tới QEMU.</summary>
    private static readonly TimeSpan Settle = TimeSpan.FromMilliseconds(300);
    private static readonly TimeSpan RetryDelay = TimeSpan.FromMilliseconds(150);

    /// <summary>
    /// Chờ tới khi QEMU thật sự nhận kết nối. Docker proxy nhận kết nối ngay cả khi trong container
    /// chưa có ai lắng nghe rồi đóng lại sau vài ms, nên connect thành công chưa đủ để coi là sẵn sàng.
    /// </summary>
    public static async Task<TcpClient> ConnectReadyAsync(int port, CancellationToken ct, TimeSpan? timeout = null)
    {
        var limit = timeout ?? DefaultTimeout;
        var clock = Stopwatch.StartNew();
        while (clock.Elapsed < limit)
        {
            var client = new TcpClient { NoDelay = true };
            try
            {
                await client.ConnectAsync("127.0.0.1", port, ct);
                await Task.Delay(Settle, ct);
                if (!ClosedByPeer(client.Client)) return client;
            }
            catch (SocketException) { }
            catch { client.Dispose(); throw; }
            client.Dispose();
            await Task.Delay(RetryDelay, ct);
        }
        throw ApiException.BadRequest($"Không kết nối được QEMU qua cổng {port}.");
    }

    /// <summary>Đọc được nhưng không có byte nào = đầu kia đã đóng. Không lấy mất dữ liệu đang chờ.</summary>
    private static bool ClosedByPeer(Socket socket) => socket.Poll(0, SelectMode.SelectRead) && socket.Available == 0;
}
