using System.Globalization;
using System.Net;
using System.Text.Json;
using Microsoft.AspNetCore.SignalR;

namespace TeamWorkspace.Modules.IotLab;

public sealed record BlynkFrame(string Server, Dictionary<int, double> Values);

/// <summary>Một thiết bị trong một lần đồng bộ. Chỉ nhận số chân và số đo, không nhận URL từ trình duyệt.</summary>
public sealed class BlynkDevice(HttpClient http, string server, string authToken)
{
    public const string ClientName = "iot-blynk";
    private string _server = server;
    private Dictionary<int, double> _sent = [];

    public static bool IsServer(string host) => host is "blynk.cloud" or "sgp1.blynk.cloud"
        or "fra1.blynk.cloud" or "lon1.blynk.cloud" or "ny3.blynk.cloud" or "blr1.blynk.cloud";

    public async Task<BlynkFrame> SyncAsync(int[] switches, Dictionary<int, double> readings, CancellationToken ct)
    {
        var pins = switches.Concat(readings.Keys).ToArray();
        if (pins.Length is < 1 or > 16 || pins.Any(p => p is < 0 or > 255) ||
            pins.Distinct().Count() != pins.Length || readings.Values.Any(v => !double.IsFinite(v)))
            throw new HubException("Dùng 1–16 Virtual Pin khác nhau (V0–V255) và số đo hợp lệ.");

        var values = new Dictionary<int, double>(readings);
        if (switches.Length > 0)
        {
            var response = await RequestAsync("get", string.Join('&', switches.Select(p => $"v{p}")), ct);
            try
            {
                using var json = JsonDocument.Parse(response);
                foreach (var p in switches)
                {
                    var value = json.RootElement;
                    if (value.ValueKind == JsonValueKind.Object)
                    {
                        if (!value.TryGetProperty($"v{p}", out var item) && !value.TryGetProperty($"V{p}", out item))
                            throw new HubException($"Chưa có giá trị V{p}. Hãy bật/tắt công tắc trong Blynk.");
                        value = item;
                    }
                    else if (switches.Length != 1) throw new JsonException();
                    if (value.ValueKind == JsonValueKind.Array && value.GetArrayLength() == 1) value = value[0];
                    if (!double.TryParse(value.ToString(), NumberStyles.Float, CultureInfo.InvariantCulture, out var level)
                        || level is not (0 or 1))
                        throw new HubException($"Đặt công tắc V{p} ở chế độ 0/1 trong Blynk.");
                    values[p] = level;
                }
            }
            catch (JsonException) { throw new HubException("Không đọc được công tắc. Kiểm tra Datastream và giá trị ban đầu trên Blynk."); }
        }

        var changed = readings.Where(kv => !_sent.TryGetValue(kv.Key, out var prev) || prev != kv.Value).ToArray();
        if (changed.Length > 0)
        {
            var query = string.Join('&', changed.Select(kv => FormattableString.Invariant($"v{kv.Key}={kv.Value:R}")));
            await RequestAsync(changed.Length == 1 ? "update" : "batch/update", query, ct);
        }
        _sent = new(readings);
        return new BlynkFrame(_server, values);
    }

    private async Task<string> RequestAsync(string operation, string query, CancellationToken ct)
    {
        if (!IsServer(_server) || string.IsNullOrWhiteSpace(authToken))
            throw new HubException("Kiểm tra máy chủ và Auth Token Blynk của đồ án ở backend.");

        var path = $"/external/api/{operation}?token={Uri.EscapeDataString(authToken)}&{query}";
        try
        {
            for (var attempt = 0; ; attempt++)
            {
                using var res = await http.GetAsync($"https://{_server}{path}", ct);
                // GeoDNS có thể trả 308. Chỉ lấy tên miền vùng đã biết, không chuyển token theo URL tùy ý.
                if (res.StatusCode == HttpStatusCode.PermanentRedirect && attempt == 0 &&
                    res.Headers.Location is { IsAbsoluteUri: true, Scheme: "https", IsDefaultPort: true } region &&
                    IsServer(region.Host))
                {
                    _server = region.Host;
                    continue;
                }
                if (res.IsSuccessStatusCode) return await res.Content.ReadAsStringAsync(ct);
                throw res.StatusCode switch
                {
                    HttpStatusCode.TooManyRequests => new HubException("Blynk đang giới hạn yêu cầu. Đợi một lúc rồi kết nối lại."),
                    HttpStatusCode.BadRequest or HttpStatusCode.Unauthorized or HttpStatusCode.Forbidden =>
                        new HubException("Blynk từ chối yêu cầu. Kiểm tra Auth Token, vùng máy chủ, số chân và kiểu Datastream."),
                    _ => new HubException($"Không thể đồng bộ với Blynk (HTTP {(int)res.StatusCode})."),
                };
            }
        }
        catch (HttpRequestException) { throw new HubException("Backend không kết nối được Blynk Cloud."); }
        catch (OperationCanceledException) when (!ct.IsCancellationRequested) { throw new HubException("Blynk Cloud phản hồi quá chậm."); }
    }
}
