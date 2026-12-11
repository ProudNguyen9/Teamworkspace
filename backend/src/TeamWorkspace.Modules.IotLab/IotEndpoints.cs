using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;
using TeamWorkspace.Modules.Work;
using TeamWorkspace.SharedKernel;

namespace TeamWorkspace.Modules.IotLab;

public sealed record IotDocDto(Guid ProjectId, string SketchSource, string CircuitJson, DateTimeOffset UpdatedAt);
public sealed record IotDocSaveRequest(string? SketchSource = null, string? CircuitJson = null);
public sealed record SimStartResponse(Guid SessionId, string Status);
public sealed record SimStatusResponse(Guid SessionId, string Status, string? Error, DateTimeOffset CreatedAt);
public sealed record PinInjectRequest(int Pin, int? Level = null);
public sealed record SerialWriteRequest(string Data);
public sealed record PinCommandRequest(string Command);
public sealed record MqttPublishRequest(string Topic, string Payload, bool Retain = false);

public sealed partial class IotLabModule
{
    public void MapIotEndpoints(IEndpointRouteBuilder root)
    {
        var g = root.MapGroup("/api/v1/workspaces/{slug}/projects/{pid:guid}/iot").WithTags("IoT Lab").RequireAuthorization();
        var sg = root.MapGroup("/api/v1/iot/sim").WithTags("IoT Sim").RequireAuthorization();

        // ---------- tài liệu IoT (sketch + circuit) ----------
        g.MapGet("/", async (string slug, Guid pid, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var (ws, p, _, _) = await ProjectAccess.RequireReadAsync(db, slug, pid, me.RequiredUserId, ct);
            if (p.Kind != ProjectKind.Iot) throw ApiException.BadRequest("Project này không phải loại IoT.");
            var doc = await GetOrCreateDoc(db, p, ct);
            return TypedResults.Ok(new IotDocDto(doc.ProjectId, doc.SketchSource, doc.CircuitJson, doc.UpdatedAt));
        });

        g.MapPut("/", async (string slug, Guid pid, IotDocSaveRequest r, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var (_, p, _, _) = await ProjectAccess.RequireWriteAsync(db, slug, pid, me.RequiredUserId, ct);
            if (p.Kind != ProjectKind.Iot) throw ApiException.BadRequest("Project này không phải loại IoT.");
            if (r.SketchSource is { Length: > 200_000 }) throw ApiException.BadRequest("Sketch quá lớn (tối đa 200KB).");
            if (r.CircuitJson is { Length: > 2_000_000 }) throw ApiException.BadRequest("Sơ đồ mạch quá lớn (tối đa 2MB).");
            var doc = await GetOrCreateDoc(db, p, ct);
            if (r.SketchSource is not null) doc.SketchSource = r.SketchSource;
            if (r.CircuitJson is not null) doc.CircuitJson = r.CircuitJson;
            await db.SaveChangesAsync(ct);
            return TypedResults.Ok(new IotDocDto(doc.ProjectId, doc.SketchSource, doc.CircuitJson, doc.UpdatedAt));
        });

        // ---------- phiên mô phỏng ----------
        g.MapPost("/sim", async (string slug, Guid pid, IotDocSaveRequest? r, ICurrentUser me, TwDbContext db, SimManager sim, CancellationToken ct) =>
        {
            var (_, p, _, _) = await ProjectAccess.RequireWriteAsync(db, slug, pid, me.RequiredUserId, ct);
            if (p.Kind != ProjectKind.Iot) throw ApiException.BadRequest("Project này không phải loại IoT.");
            var doc = await GetOrCreateDoc(db, p, ct);
            // nếu client gửi kèm sketch/circuit khi bấm Run → lưu luôn (tránh mất thay đổi chưa lưu)
            if (r?.SketchSource is not null) doc.SketchSource = r.SketchSource;
            if (r?.CircuitJson is not null) doc.CircuitJson = r.CircuitJson;
            if (r is not null) await db.SaveChangesAsync(ct);
            if (string.IsNullOrWhiteSpace(doc.SketchSource)) throw ApiException.BadRequest("Chưa có mã nguồn firmware để biên dịch.");
            var s = await sim.StartAsync(me.RequiredUserId, slug, pid, doc.SketchSource, ct);
            return TypedResults.Ok(new SimStartResponse(s.Id, s.Status));
        });

        g.MapGet("/sim", async (string slug, Guid pid, ICurrentUser me, TwDbContext db, SimManager sim, CancellationToken ct) =>
        {
            var (_, _, _, _) = await ProjectAccess.RequireReadAsync(db, slug, pid, me.RequiredUserId, ct);
            var s = sim.All.FirstOrDefault(x => x.ProjectId == pid && x.OwnerId == me.RequiredUserId);
            return TypedResults.Ok(s is null ? null : new SimStatusResponse(s.Id, s.Status, s.Error, s.CreatedAt));
        });

        sg.MapGet("/{sid:guid}", (Guid sid, ICurrentUser me, SimManager sim) =>
        {
            var s = sim.Get(sid);
            if (s is null || s.OwnerId != me.RequiredUserId) throw ApiException.NotFound("Phiên mô phỏng không tồn tại.");
            return TypedResults.Ok(new SimStatusResponse(s.Id, s.Status, s.Error, s.CreatedAt));
        });

        sg.MapDelete("/{sid:guid}", async (Guid sid, ICurrentUser me, SimManager sim, CancellationToken ct) =>
        {
            var s = sim.Get(sid);
            if (s is null || s.OwnerId != me.RequiredUserId) throw ApiException.NotFound("Phiên mô phỏng không tồn tại.");
            await sim.StopAsync(sid, "người dùng dừng", ct);
            return TypedResults.NoContent();
        });

        // Tải flash_image.bin đã biên dịch — dùng để nạp board thật (esptool-js trên trình duyệt).
        sg.MapGet("/{sid:guid}/firmware", (Guid sid, ICurrentUser me, SimManager sim) =>
        {
            var s = sim.Get(sid);
            if (s is null || s.OwnerId != me.RequiredUserId) throw ApiException.NotFound("Phiên mô phỏng không tồn tại.");
            var path = Path.Combine(s.Dir, "out", "flash_image.bin");
            if (!File.Exists(path)) throw ApiException.BadRequest("Firmware chưa biên dịch xong.");
            return TypedResults.File(File.OpenRead(path), "application/octet-stream", "flash_image.bin");
        });

        sg.MapPost("/{sid:guid}/pin", async (Guid sid, PinInjectRequest r, ICurrentUser me, SimManager sim, CancellationToken ct) =>
        {
            var s = sim.Get(sid);
            if (s is null || s.OwnerId != me.RequiredUserId) throw ApiException.NotFound("Phiên mô phỏng không tồn tại.");
            if (r.Pin is < 0 or > 39) throw ApiException.BadRequest("Chân GPIO hợp lệ: 0–39.");
            await sim.InjectPinAsync(sid, r.Pin, r.Level, ct);
            return TypedResults.NoContent();
        });

        sg.MapPost("/{sid:guid}/cmd", async (Guid sid, PinCommandRequest r, ICurrentUser me, SimManager sim, CancellationToken ct) =>
        {
            var s = sim.Get(sid);
            if (s is null || s.OwnerId != me.RequiredUserId) throw ApiException.NotFound("Phiên mô phỏng không tồn tại.");
            await sim.PinCommandAsync(sid, r.Command, ct);
            return TypedResults.NoContent();
        });

        sg.MapPost("/{sid:guid}/mqtt", async (Guid sid, MqttPublishRequest r, ICurrentUser me, SimManager sim, CancellationToken ct) =>
        {
            var s = sim.Get(sid);
            if (s is null || s.OwnerId != me.RequiredUserId) throw ApiException.NotFound("Phiên mô phỏng không tồn tại.");
            await sim.PublishMqttAsync(sid, r.Topic, r.Payload, r.Retain, ct);
            return TypedResults.NoContent();
        });

        sg.MapPost("/{sid:guid}/serial", async (Guid sid, SerialWriteRequest r, ICurrentUser me, SimManager sim, CancellationToken ct) =>
        {
            var s = sim.Get(sid);
            if (s is null || s.OwnerId != me.RequiredUserId) throw ApiException.NotFound("Phiên mô phỏng không tồn tại.");
            if (r.Data.Length > 4096) throw ApiException.BadRequest("Dữ liệu serial tối đa 4KB mỗi lần.");
            await sim.WriteSerialAsync(sid, r.Data, ct);
            return TypedResults.NoContent();
        });
    }

    private static async Task<IotProject> GetOrCreateDoc(TwDbContext db, Project p, CancellationToken ct)
    {
        var doc = await db.Set<IotProject>().FirstOrDefaultAsync(x => x.ProjectId == p.Id, ct);
        if (doc is not null) return doc;
        doc = new IotProject { ProjectId = p.Id, WorkspaceId = p.WorkspaceId, SketchSource = DefaultSketch, CircuitJson = DefaultCircuit };
        db.Add(doc);
        await db.SaveChangesAsync(ct);
        return doc;
    }

    // Sketch mặc định: LED GPIO2 nháy + nút GPIO23 + serial — khớp circuit mặc định.
    internal const string DefaultSketch = """
// DNTU IoT Lab — sketch mặc định: LED nháy + nút bấm + serial.
// Nạp được vào board ESP32 thật mà không cần sửa.
const int LED_PIN = 2;
const int BTN_PIN = 23;

unsigned long lastBlink = 0;
bool ledOn = false;
int lastBtn = -1;

void setup() {
  Serial.begin(115200);
  delay(100);
  Serial.println("[DNTU-IoT] Firmware mac dinh — ESP32");
  pinMode(LED_PIN, OUTPUT);
  pinMode(BTN_PIN, INPUT_PULLUP);
}

void loop() {
  unsigned long now = millis();
  if (now - lastBlink >= 500) {
    lastBlink = now;
    ledOn = !ledOn;
    digitalWrite(LED_PIN, ledOn ? HIGH : LOW);
    Serial.printf("LED %s\n", ledOn ? "ON " : "OFF");
  }
  int btn = digitalRead(BTN_PIN);
  if (btn != lastBtn) {
    lastBtn = btn;
    Serial.printf("BTN %s\n", btn == LOW ? "PRESSED" : "RELEASED");
  }
}
""";

    // Circuit mặc định: ESP32 + LED (GPIO2 → trở 330Ω → anode, cathode→GND) + nút (GPIO23↔GND).
    internal const string DefaultCircuit = """
{"version":1,"parts":[
{"id":"board1","type":"esp32-devkit","x":320,"y":40,"props":{}},
{"id":"r1","type":"resistor","x":320,"y":500,"props":{"ohms":330}},
{"id":"led1","type":"led","x":320,"y":560,"props":{"color":"red"}},
{"id":"btn1","type":"button","x":620,"y":560,"props":{}}
],"wires":[
{"id":"w1","a":{"part":"board1","pin":"GPIO2"},"b":{"part":"r1","pin":"1"},"color":"#e5484d"},
{"id":"w2","a":{"part":"r1","pin":"2"},"b":{"part":"led1","pin":"A"},"color":"#e5484d"},
{"id":"w3","a":{"part":"led1","pin":"K"},"b":{"part":"board1","pin":"GND2"},"color":"#24262b"},
{"id":"w4","a":{"part":"btn1","pin":"1"},"b":{"part":"board1","pin":"GPIO23"},"color":"#00a57d"},
{"id":"w5","a":{"part":"btn1","pin":"2"},"b":{"part":"board1","pin":"GND3"},"color":"#24262b"}
]}
""";
}
