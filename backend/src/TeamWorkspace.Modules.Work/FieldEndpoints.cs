using System.Text.Json;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;
using TeamWorkspace.Modules.Workspaces;
using TeamWorkspace.SharedKernel;

namespace TeamWorkspace.Modules.Work;

public sealed record CustomFieldRequest(string? Name = null, Guid? KindId = null, string? Type = null, string? OptionsJson = null,
    bool? Required = null, int? Position = null);
public sealed record CustomFieldDto(Guid Id, Guid? KindId, string? KindName, string Name, string Type, string OptionsJson, bool Required, int Position);
public sealed record WorklogRequest(int Minutes, DateOnly? WorkDate = null, string? Note = null);
public sealed record WorklogDto(Guid Id, Guid UserId, string UserName, string? UserAvatar, int Minutes, DateOnly WorkDate, string Note, DateTimeOffset CreatedAt);
public sealed record CustomFieldValueDto(Guid FieldId, string Name, string Type, bool Required, JsonElement Value);

public sealed partial class WorkModule
{
    public void MapFieldEndpoints(IEndpointRouteBuilder root)
    {
        var g = root.MapGroup("/api/v1/workspaces/{slug}/projects/{pid:guid}").WithTags("CustomFields").RequireAuthorization();

        // ---------- định nghĩa trường tùy chỉnh ----------
        g.MapGet("/custom-fields", async (string slug, Guid pid, Guid? kindId, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var (_, p, _, _) = await ProjectAccess.RequireReadAsync(db, slug, pid, me.RequiredUserId, ct);
            var q = db.Set<CustomFieldDef>().Where(f => f.ProjectId == p.Id);
            if (kindId is not null) q = q.Where(f => f.KindId == null || f.KindId == kindId);
            var rows = await q.OrderBy(f => f.Position).ToListAsync(ct);
            var kinds = await db.Set<ItemKind>().Where(k => k.ProjectId == p.Id).ToDictionaryAsync(k => k.Id, k => k.Name, ct);
            return TypedResults.Ok(rows.Select(f => new CustomFieldDto(f.Id, f.KindId,
                f.KindId is not null && kinds.TryGetValue(f.KindId.Value, out var kn) ? kn : null,
                f.Name, f.Type.ToString(), f.OptionsJson, f.Required, f.Position)));
        });

        g.MapPost("/custom-fields", async (string slug, Guid pid, CustomFieldRequest r, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var (_, p) = await ProjectAccess.RequireAdminAsync(db, slug, pid, me.RequiredUserId, ct);
            var v = new Validation().Required(r.Name, "name", "Tên trường", 80, 1);
            if (!Enum.TryParse<CustomFieldType>(r.Type ?? "Text", true, out var type)) v.Add("type", "Kiểu trường phải là Text, Number, Date, Select, Checkbox hoặc Member.");
            if (r.KindId is not null && !await db.Set<ItemKind>().AnyAsync(k => k.Id == r.KindId && k.ProjectId == p.Id, ct)) v.Add("kindId", "Loại công việc không tồn tại.");
            var options = r.OptionsJson ?? "[]";
            try { JsonDocument.Parse(options); } catch { v.Add("optionsJson", "Danh sách lựa chọn không phải JSON."); }
            v.ThrowIfInvalid();
            var max = await db.Set<CustomFieldDef>().Where(f => f.ProjectId == p.Id).MaxAsync(f => (int?)f.Position, ct) ?? 0;
            var f = new CustomFieldDef { ProjectId = p.Id, KindId = r.KindId == Guid.Empty ? null : r.KindId, Name = r.Name!.Trim(), Type = type, OptionsJson = options, Required = r.Required == true, Position = max + 1000 };
            db.Add(f);
            await db.SaveChangesAsync(ct);
            return TypedResults.Created("", f.Id);
        });

        g.MapPatch("/custom-fields/{fid:guid}", async (string slug, Guid pid, Guid fid, CustomFieldRequest r, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var (_, p) = await ProjectAccess.RequireAdminAsync(db, slug, pid, me.RequiredUserId, ct);
            var f = await db.Set<CustomFieldDef>().FirstOrDefaultAsync(x => x.Id == fid && x.ProjectId == p.Id, ct) ?? throw ApiException.NotFound();
            if (r.Name is not null) { new Validation().Required(r.Name, "name", "Tên trường", 80, 1).ThrowIfInvalid(); f.Name = r.Name.Trim(); }
            if (r.Type is not null && Enum.TryParse<CustomFieldType>(r.Type, true, out var t)) f.Type = t;
            if (r.OptionsJson is not null) { try { JsonDocument.Parse(r.OptionsJson); f.OptionsJson = r.OptionsJson; } catch { throw ApiException.BadRequest("Options không phải JSON.", "optionsJson"); } }
            if (r.Required is not null) f.Required = r.Required.Value;
            if (r.Position is not null) f.Position = r.Position.Value;
            if (r.KindId is not null) f.KindId = r.KindId == Guid.Empty ? null : r.KindId;
            await db.SaveChangesAsync(ct);
            return TypedResults.NoContent();
        });

        g.MapDelete("/custom-fields/{fid:guid}", async (string slug, Guid pid, Guid fid, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var (_, p) = await ProjectAccess.RequireAdminAsync(db, slug, pid, me.RequiredUserId, ct);
            var f = await db.Set<CustomFieldDef>().FirstOrDefaultAsync(x => x.Id == fid && x.ProjectId == p.Id, ct) ?? throw ApiException.NotFound();
            db.RemoveRange(await db.Set<CustomFieldValue>().Where(v => v.FieldId == fid).ToListAsync(ct));
            f.DeletedAt = DateTimeOffset.UtcNow;
            await db.SaveChangesAsync(ct);
            return TypedResults.NoContent();
        });

        // ---------- giá trị trường tùy chỉnh trên item ----------
        var ig = root.MapGroup("/api/v1/workspaces/{slug}/projects/{pid:guid}/items/{iid:guid}").WithTags("WorkItems").RequireAuthorization();

        ig.MapGet("/custom-values", async (string slug, Guid pid, Guid iid, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var (_, p, _, _) = await ProjectAccess.RequireReadAsync(db, slug, pid, me.RequiredUserId, ct);
            var item = await db.Set<WorkItem>().FirstOrDefaultAsync(i => i.Id == iid && i.ProjectId == p.Id, ct) ?? throw ApiException.NotFound();
            return TypedResults.Ok(await GetCustomValuesAsync(db, item, ct));
        });

        // ---------- ghi giờ làm việc ----------
        ig.MapGet("/worklogs", async (string slug, Guid pid, Guid iid, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            await ProjectAccess.RequireReadAsync(db, slug, pid, me.RequiredUserId, ct);
            var rows = await db.Set<Worklog>().Where(w => w.ItemId == iid).OrderByDescending(w => w.WorkDate).ToListAsync(ct);
            return TypedResults.Ok(await ToWorklogDtos(rows, db, ct));
        });

        ig.MapPost("/worklogs", async (string slug, Guid pid, Guid iid, WorklogRequest r, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var uid = me.RequiredUserId;
            await ProjectAccess.RequireWriteAsync(db, slug, pid, uid, ct);
            if (!await db.Set<WorkItem>().AnyAsync(i => i.Id == iid && i.ProjectId == pid, ct)) throw ApiException.NotFound();
            var v = new Validation();
            if (r.Minutes < 1 || r.Minutes > 24 * 60) v.Add("minutes", "Số phút phải từ 1 đến 1440.");
            v.MaxLength(r.Note, "note", "Ghi chú", 500);
            v.ThrowIfInvalid();
            var w = new Worklog { ItemId = iid, UserId = uid, Minutes = r.Minutes, WorkDate = r.WorkDate ?? DateOnly.FromDateTime(DateTime.UtcNow), Note = r.Note?.Trim() ?? "" };
            db.Add(w);
            ActivityLog.Add(db, iid, uid, "worklog", "minutes", null, r.Minutes.ToString());
            await db.SaveChangesAsync(ct);
            var rows = await ToWorklogDtos([w], db, ct);
            return TypedResults.Created("", rows[0]);
        });

        ig.MapDelete("/worklogs/{wid:guid}", async (string slug, Guid pid, Guid iid, Guid wid, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var uid = me.RequiredUserId;
            var (_, p, wsm, _) = await ProjectAccess.RequireWriteAsync(db, slug, pid, uid, ct);
            var w = await db.Set<Worklog>().FirstOrDefaultAsync(x => x.Id == wid && x.ItemId == iid, ct) ?? throw ApiException.NotFound();
            var wsAdmin = wsm.Role is WsRole.Owner or WsRole.Admin;
            if (w.UserId != uid && !wsAdmin) throw ApiException.Forbidden("Chỉ người ghi giờ (hoặc admin workspace) mới được xóa.");
            db.Remove(w);
            ActivityLog.Add(db, iid, uid, "worklog_removed", "minutes", w.Minutes.ToString(), null);
            await db.SaveChangesAsync(ct);
            return TypedResults.NoContent();
        });
    }

    /// <summary>Trường tùy chỉnh áp dụng cho item (theo loại công việc) kèm giá trị đã nhập.</summary>
    public static async Task<List<CustomFieldValueDto>> GetCustomValuesAsync(TwDbContext db, WorkItem item, CancellationToken ct)
    {
        var defs = await db.Set<CustomFieldDef>().Where(f => f.ProjectId == item.ProjectId && (f.KindId == null || f.KindId == item.KindId))
            .OrderBy(f => f.Position).ToListAsync(ct);
        if (defs.Count == 0) return [];
        var vals = await db.Set<CustomFieldValue>().Where(v => v.ItemId == item.Id).ToDictionaryAsync(v => v.FieldId, v => v.ValueJson, ct);
        return defs.Select(d => new CustomFieldValueDto(d.Id, d.Name, d.Type.ToString(), d.Required,
            vals.TryGetValue(d.Id, out var raw) ? JsonDocument.Parse(raw).RootElement.Clone() : JsonDocument.Parse("null").RootElement.Clone())).ToList();
    }

    /// <summary>Ghi giá trị trường tùy chỉnh cho item — chỉ chấp nhận field thuộc project và áp dụng cho kind của item.</summary>
    public static async Task SetCustomValuesAsync(TwDbContext db, WorkItem item, Guid uid, Dictionary<Guid, JsonElement> values, CancellationToken ct)
    {
        var defs = await db.Set<CustomFieldDef>().Where(f => f.ProjectId == item.ProjectId && (f.KindId == null || f.KindId == item.KindId)).ToListAsync(ct);
        var defIds = defs.Select(d => d.Id).ToHashSet();
        var existing = await db.Set<CustomFieldValue>().Where(v => v.ItemId == item.Id).ToListAsync(ct);
        foreach (var (fid, val) in values)
        {
            if (!defIds.Contains(fid)) throw ApiException.BadRequest($"Trường tùy chỉnh {fid} không áp dụng cho công việc này.");
            var def = defs.First(d => d.Id == fid);
            var raw = val.GetRawText();
            ValidateFieldValue(def, val);
            var row = existing.FirstOrDefault(v => v.FieldId == fid);
            if (val.ValueKind == JsonValueKind.Null)
            {
                if (row is not null) db.Remove(row);
                continue;
            }
            if (row is null) db.Add(new CustomFieldValue { ItemId = item.Id, FieldId = fid, ValueJson = raw });
            else row.ValueJson = raw;
            ActivityLog.Add(db, item.Id, uid, "updated", $"field:{def.Name}", row?.ValueJson, raw);
        }
    }

    private static void ValidateFieldValue(CustomFieldDef def, JsonElement val)
    {
        if (val.ValueKind == JsonValueKind.Null) return;
        var ok = def.Type switch
        {
            CustomFieldType.Text => val.ValueKind == JsonValueKind.String && val.GetString()!.Length <= 2000,
            CustomFieldType.Number => val.ValueKind == JsonValueKind.Number,
            CustomFieldType.Date => val.ValueKind == JsonValueKind.String && DateOnly.TryParse(val.GetString(), out _),
            CustomFieldType.Checkbox => val.ValueKind is JsonValueKind.True or JsonValueKind.False,
            CustomFieldType.Member => val.ValueKind == JsonValueKind.String && Guid.TryParse(val.GetString(), out _),
            CustomFieldType.Select => val.ValueKind == JsonValueKind.String
                && JsonSerializer.Deserialize<List<string>>(def.OptionsJson)?.Contains(val.GetString()!) == true,
            _ => false,
        };
        if (!ok) throw ApiException.BadRequest($"Giá trị không hợp lệ cho trường \"{def.Name}\" (kiểu {def.Type}).");
    }

    private static async Task<List<WorklogDto>> ToWorklogDtos(List<Worklog> rows, TwDbContext db, CancellationToken ct)
    {
        var userIds = rows.Select(w => w.UserId).Distinct().ToList();
        var users = await db.Set<Modules.Identity.User>().Where(u => userIds.Contains(u.Id)).ToDictionaryAsync(u => u.Id, ct);
        return rows.Select(w => new WorklogDto(w.Id, w.UserId,
            users.TryGetValue(w.UserId, out var u) ? u.DisplayName : "?", u?.AvatarUrl, w.Minutes, w.WorkDate, w.Note, w.CreatedAt)).ToList();
    }
}
