using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;
using TeamWorkspace.Modules.Work;
using TeamWorkspace.SharedKernel;

namespace TeamWorkspace.Modules.NetLab;

public sealed record NetDocDto(
    Guid ProjectId,
    string TopologyJson,
    string? ConfigsJson,
    string? Physical3dJson,
    string? ShareToken,
    DateTimeOffset UpdatedAt);

public sealed record NetDocSaveRequest(
    string? TopologyJson = null,
    string? ConfigsJson = null,
    string? Physical3dJson = null,
    DateTimeOffset? BaseUpdatedAt = null);

public sealed record NetShareToggleRequest(bool Enable);
public sealed record NetShareDto(string? Token);
public sealed record NetSharedDocDto(string ProjectName, string TopologyJson, string? ConfigsJson, string? Physical3dJson);

public sealed record NetSimStartRequest(string? TopologyJson = null, string? ConfigsJson = null);
public sealed record NetSimStartResponse(Guid SessionId, string Status);
public sealed record NetSimStatusResponse(Guid SessionId, string Status, string? Error, DateTimeOffset CreatedAt);
public sealed record NetSimExecRequest(string DeviceId, string Command);
public sealed record NetSimExecResponse(string Output);
public sealed record NetSimLinkRequest(string LinkId, bool Up);

public sealed partial class NetLabModule
{
    public void MapNetEndpoints(IEndpointRouteBuilder root)
    {
        var g = root.MapGroup("/api/v1/workspaces/{slug}/projects/{pid:guid}/network").WithTags("Network Lab").RequireAuthorization();
        var sg = root.MapGroup("/api/v1/net/sim").WithTags("Network Sim").RequireAuthorization();
        var pub = root.MapGroup("/api/v1/net/shared").WithTags("Network Share").AllowAnonymous();

        // ---------- Tài liệu Network Lab ----------
        g.MapGet("/", async (string slug, Guid pid, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var (_, p, _, _) = await ProjectAccess.RequireReadAsync(db, slug, pid, me.RequiredUserId, ct);
            if (p.Kind != ProjectKind.Network) throw ApiException.BadRequest("Project này không phải loại Mạng & Server.");
            var doc = await GetOrCreateDocAsync(db, p, ct);
            return TypedResults.Ok(ToDto(doc));
        });

        g.MapPut("/", async (string slug, Guid pid, NetDocSaveRequest r, ICurrentUser me, TwDbContext db, IRealtimePusher rt, CancellationToken ct) =>
        {
            var (_, p, _, _) = await ProjectAccess.RequireWriteAsync(db, slug, pid, me.RequiredUserId, ct);
            if (p.Kind != ProjectKind.Network) throw ApiException.BadRequest("Project này không phải loại Mạng & Server.");
            if (r.TopologyJson is { Length: > 4_000_000 }) throw ApiException.BadRequest("Tài liệu sơ đồ mạng quá lớn (tối đa 4MB).");
            if (r.ConfigsJson is { Length: > 2_000_000 }) throw ApiException.BadRequest("Cấu hình thiết bị quá lớn (tối đa 2MB).");
            if (r.Physical3dJson is { Length: > 2_000_000 }) throw ApiException.BadRequest("Bố cục 3D quá lớn (tối đa 2MB).");

            var doc = await GetOrCreateDocAsync(db, p, ct);
            if (r.BaseUpdatedAt is { } baseAt && baseAt != doc.UpdatedAt)
                throw ApiException.Conflict("Thành viên khác vừa lưu thay đổi mới cho sơ đồ mạng này.", "baseUpdatedAt");

            if (r.TopologyJson is not null) doc.TopologyJson = r.TopologyJson;
            if (r.ConfigsJson is not null) doc.ConfigsJson = r.ConfigsJson;
            if (r.Physical3dJson is not null) doc.Physical3dJson = r.Physical3dJson;
            await db.SaveChangesAsync(ct);
            await rt.PushToGroupAsync("board-" + pid, "net.updated", new { projectId = pid, updatedAt = doc.UpdatedAt, by = me.RequiredUserId }, ct);
            return TypedResults.Ok(ToDto(doc));
        });

        // ---------- Chia sẻ read-only ----------
        g.MapPost("/share", async (string slug, Guid pid, NetShareToggleRequest r, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var (_, p, _, _) = await ProjectAccess.RequireWriteAsync(db, slug, pid, me.RequiredUserId, ct);
            if (p.Kind != ProjectKind.Network) throw ApiException.BadRequest("Project này không phải loại Mạng & Server.");
            var doc = await GetOrCreateDocAsync(db, p, ct);
            doc.ShareToken = r.Enable ? (doc.ShareToken ?? Guid.CreateVersion7()) : null;
            await db.SaveChangesAsync(ct);
            return TypedResults.Ok(new NetShareDto(doc.ShareToken?.ToString("N")));
        });

        pub.MapGet("/{token}", async (string token, TwDbContext db, CancellationToken ct) =>
        {
            if (!Guid.TryParseExact(token, "N", out var tk)) throw ApiException.NotFound("Link không hợp lệ.");
            var doc = await db.Set<NetProject>().FirstOrDefaultAsync(x => x.ShareToken == tk, ct)
                ?? throw ApiException.NotFound("Link chia sẻ không tồn tại hoặc đã bị tắt.");
            var proj = await db.Set<Project>().FirstAsync(x => x.Id == doc.ProjectId, ct);
            return TypedResults.Ok(new NetSharedDocDto(proj.Name, doc.TopologyJson, doc.ConfigsJson, doc.Physical3dJson));
        });

        // ---------- Phiên Docker Linux NetLab thật ----------
        g.MapPost("/sim", async (string slug, Guid pid, NetSimStartRequest? r, HttpRequest request, ICurrentUser me, TwDbContext db, NetSimManager sim, CancellationToken ct) =>
        {
            var (_, p, _, _) = await ProjectAccess.RequireWriteAsync(db, slug, pid, me.RequiredUserId, ct);
            if (p.Kind != ProjectKind.Network) throw ApiException.BadRequest("Project này không phải loại Mạng & Server.");
            var doc = await GetOrCreateDocAsync(db, p, ct);

            // Lượt chạy AI Agent chỉ chạy trên bản nháp, tuyệt đối không tự ghi đè DB khi chưa được lưu.
            var topology = r?.TopologyJson ?? doc.TopologyJson;
            var configs = r?.ConfigsJson ?? doc.ConfigsJson;
            if (r is not null && !request.Headers.ContainsKey("X-Ai-Agent-Run"))
            {
                if (r.TopologyJson is not null) doc.TopologyJson = r.TopologyJson;
                if (r.ConfigsJson is not null) doc.ConfigsJson = r.ConfigsJson;
                await db.SaveChangesAsync(ct);
            }

            var s = await sim.StartAsync(me.RequiredUserId, slug, pid, topology, configs, ct);
            return TypedResults.Ok(new NetSimStartResponse(s.Id, s.Status));
        });

        sg.MapGet("/{sid:guid}", (Guid sid, ICurrentUser me, NetSimManager sim) =>
        {
            var s = sim.Get(sid) ?? throw ApiException.NotFound("Phiên mô phỏng không tồn tại.");
            if (s.OwnerId != me.RequiredUserId) throw ApiException.Forbidden();
            return TypedResults.Ok(new NetSimStatusResponse(s.Id, s.Status, s.Error, s.CreatedAt));
        });

        sg.MapDelete("/{sid:guid}", async (Guid sid, ICurrentUser me, NetSimManager sim, CancellationToken ct) =>
        {
            var s = sim.Get(sid) ?? throw ApiException.NotFound("Phiên mô phỏng không tồn tại.");
            if (s.OwnerId != me.RequiredUserId) throw ApiException.Forbidden();
            await sim.StopAsync(sid, "user", ct);
            return TypedResults.NoContent();
        });

        sg.MapPost("/{sid:guid}/exec", async (Guid sid, NetSimExecRequest r, ICurrentUser me, NetSimManager sim, CancellationToken ct) =>
        {
            var s = sim.Get(sid) ?? throw ApiException.NotFound("Phiên mô phỏng không tồn tại.");
            if (s.OwnerId != me.RequiredUserId) throw ApiException.Forbidden();
            var output = await sim.ExecCommandAsync(sid, r.DeviceId, r.Command, ct);
            return TypedResults.Ok(new NetSimExecResponse(output));
        });

        sg.MapPost("/{sid:guid}/link", async (Guid sid, NetSimLinkRequest r, ICurrentUser me, NetSimManager sim, CancellationToken ct) =>
        {
            var s = sim.Get(sid) ?? throw ApiException.NotFound("Phiên mô phỏng không tồn tại.");
            if (s.OwnerId != me.RequiredUserId) throw ApiException.Forbidden();
            await sim.SetLinkStateAsync(sid, r.LinkId, r.Up, ct);
            return TypedResults.NoContent();
        });

        sg.MapGet("/{sid:guid}/pcap", async (Guid sid, string linkId, ICurrentUser me, NetSimManager sim, CancellationToken ct) =>
        {
            var s = sim.Get(sid) ?? throw ApiException.NotFound("Phiên mô phỏng không tồn tại.");
            if (s.OwnerId != me.RequiredUserId) throw ApiException.Forbidden();
            var bytes = await sim.ReadPcapAsync(sid, linkId, ct);
            return Results.File(bytes, "application/vnd.tcpdump.pcap", $"{linkId}.pcap");
        });
    }

    private static async Task<NetProject> GetOrCreateDocAsync(TwDbContext db, Project p, CancellationToken ct)
    {
        var doc = await db.Set<NetProject>().FirstOrDefaultAsync(x => x.ProjectId == p.Id, ct);
        if (doc is not null) return doc;
        doc = new NetProject
        {
            ProjectId = p.Id,
            WorkspaceId = p.WorkspaceId,
            TopologyJson = "",
        };
        db.Set<NetProject>().Add(doc);
        await db.SaveChangesAsync(ct);
        return doc;
    }

    private static NetDocDto ToDto(NetProject d) =>
        new(d.ProjectId, d.TopologyJson, d.ConfigsJson, d.Physical3dJson, d.ShareToken?.ToString("N"), d.UpdatedAt);
}
