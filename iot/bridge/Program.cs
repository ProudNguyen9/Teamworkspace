// SimBridge — cầu nối Giai đoạn 0 giữa QEMU ESP32 (TCP) và trình duyệt (WebSocket).
//   QEMU pin socket (4321)  -> trạng thái chân GPIO  -> WS "/ws"
//   QEMU serial    (5555)  -> dữ liệu UART          -> WS "/ws"
//   POST /api/pin          -> "set <p> <v>"         -> QEMU (inject input)
//   POST /api/serial       -> ghi thẳng vào UART    -> QEMU
// Đây là harness thử nghiệm; kiến trúc thật (SimHost + SignalR) làm ở Giai đoạn 1.

using System.Net.WebSockets;
using System.Net.Sockets;
using System.Text;
using System.Text.Json;
using System.Collections.Concurrent;

var pinHost = Environment.GetEnvironmentVariable("QEMU_PIN_HOST") ?? "127.0.0.1";
var pinPort = int.Parse(Environment.GetEnvironmentVariable("QEMU_PIN_PORT") ?? "4321");
var serHost = Environment.GetEnvironmentVariable("QEMU_SER_HOST") ?? "127.0.0.1";
var serPort = int.Parse(Environment.GetEnvironmentVariable("QEMU_SER_PORT") ?? "5555");
var listen = Environment.GetEnvironmentVariable("BRIDGE_PORT") ?? "5900";

var builder = WebApplication.CreateBuilder(args);
builder.WebHost.UseUrls($"http://0.0.0.0:{listen}");
var app = builder.Build();
app.UseDefaultFiles();
app.UseStaticFiles();
app.UseWebSockets();

var pins = new int[64];
var clients = new ConcurrentDictionary<WebSocket, byte>();
var serialTail = new ConcurrentQueue<string>();
StreamWriter? pinWriter = null;
StreamWriter? serWriter = null;
var pinWriteLock = new SemaphoreSlim(1, 1);
var serWriteLock = new SemaphoreSlim(1, 1);

async Task BroadcastAsync(string json)
{
    var buf = Encoding.UTF8.GetBytes(json);
    foreach (var ws in clients.Keys)
    {
        if (ws.State != WebSocketState.Open) { clients.TryRemove(ws, out _); continue; }
        try { await ws.SendAsync(buf, WebSocketMessageType.Text, true, CancellationToken.None); }
        catch { clients.TryRemove(ws, out _); }
    }
}

static string Json(object o) => JsonSerializer.Serialize(o);

// ---- Kết nối pin socket của QEMU (có reconnect) ----
_ = Task.Run(async () =>
{
    while (true)
    {
        try
        {
            using var tcp = new TcpClient();
            await tcp.ConnectAsync(pinHost, pinPort);
            var stream = tcp.GetStream();
            pinWriter = new StreamWriter(stream, Encoding.ASCII) { AutoFlush = true, NewLine = "\n" };
            await BroadcastAsync(Json(new { t = "emu", up = true }));
            var reader = new StreamReader(stream, Encoding.ASCII);
            while (await reader.ReadLineAsync() is { } line)
            {
                var parts = line.Split(' ', StringSplitOptions.RemoveEmptyEntries);
                if (parts.Length >= 3 && parts[0] == "pin" &&
                    int.TryParse(parts[1], out var p) && int.TryParse(parts[2], out var v))
                {
                    if (p is >= 0 and < 64) pins[p] = v;
                    await BroadcastAsync(Json(new { t = "pin", p, v }));
                }
                else if (parts.Length >= 6 && parts[0] == "state")
                {
                    ulong outp = Convert.ToUInt64(parts[2], 16);
                    ulong en = Convert.ToUInt64(parts[4], 16);
                    for (var i = 0; i < 64; i++) pins[i] = (int)((outp & en) >> i & 1);
                    await BroadcastAsync(Json(new { t = "state", pins }));
                }
            }
        }
        catch { /* reconnect below */ }
        pinWriter = null;
        await BroadcastAsync(Json(new { t = "emu", up = false }));
        await Task.Delay(1500);
    }
});

// ---- Kết nối serial của QEMU (có reconnect) ----
_ = Task.Run(async () =>
{
    var buf = new byte[2048];
    while (true)
    {
        try
        {
            using var tcp = new TcpClient { NoDelay = true };
            await tcp.ConnectAsync(serHost, serPort);
            var stream = tcp.GetStream();
            serWriter = new StreamWriter(stream, Encoding.ASCII) { AutoFlush = true };
            int n;
            while ((n = await stream.ReadAsync(buf)) > 0)
            {
                var text = Encoding.UTF8.GetString(buf, 0, n);
                serialTail.Enqueue(text);
                while (serialTail.Count > 400) serialTail.TryDequeue(out _);
                await BroadcastAsync(Json(new { t = "serial", d = text }));
            }
        }
        catch { }
        serWriter = null;
        await Task.Delay(1500);
    }
});

// ---- API ----
app.MapPost("/api/pin", async (HttpContext ctx) =>
{
    var body = await JsonSerializer.DeserializeAsync<PinCmd>(ctx.Request.Body);
    if (body is null || body.pin is < 0 or > 63) return Results.BadRequest();
    await pinWriteLock.WaitAsync();
    try { if (pinWriter is not null) await pinWriter.WriteLineAsync($"set {body.pin} {body.level}"); }
    finally { pinWriteLock.Release(); }
    return Results.Ok();
});

app.MapPost("/api/pin/release", async (HttpContext ctx) =>
{
    var body = await JsonSerializer.DeserializeAsync<PinCmd>(ctx.Request.Body);
    if (body is null || body.pin is < 0 or > 63) return Results.BadRequest();
    await pinWriteLock.WaitAsync();
    try { if (pinWriter is not null) await pinWriter.WriteLineAsync($"rel {body.pin}"); }
    finally { pinWriteLock.Release(); }
    return Results.Ok();
});

app.MapPost("/api/serial", async (HttpContext ctx) =>
{
    var body = await JsonSerializer.DeserializeAsync<SerCmd>(ctx.Request.Body);
    if (body?.data is null) return Results.BadRequest();
    await serWriteLock.WaitAsync();
    try { if (serWriter is not null) await serWriter.WriteAsync(body.data); }
    finally { serWriteLock.Release(); }
    return Results.Ok();
});

app.MapGet("/api/state", () => Results.Json(new { pins, emu = pinWriter is not null }));

app.Map("/ws", async ctx =>
{
    if (!ctx.WebSockets.IsWebSocketRequest) { ctx.Response.StatusCode = 400; return; }
    using var ws = await ctx.WebSockets.AcceptWebSocketAsync();
    clients[ws] = 1;
    await ws.SendAsync(Encoding.UTF8.GetBytes(Json(new { t = "state", pins })),
        WebSocketMessageType.Text, true, CancellationToken.None);
    foreach (var chunk in serialTail)
        await ws.SendAsync(Encoding.UTF8.GetBytes(Json(new { t = "serial", d = chunk })),
            WebSocketMessageType.Text, true, CancellationToken.None);
    var rcv = new byte[512];
    while (ws.State == WebSocketState.Open)
    {
        try { await ws.ReceiveAsync(rcv, CancellationToken.None); }
        catch { break; }
    }
    clients.TryRemove(ws, out _);
});

app.Run();

record PinCmd(int pin, int level);
record SerCmd(string? data);
