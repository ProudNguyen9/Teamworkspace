using System.IO.Compression;
using System.Text;
using System.Text.Json;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;
using TeamWorkspace.Modules.Workspaces;
using TeamWorkspace.SharedKernel;

namespace TeamWorkspace.Modules.Work;

public sealed record WsItemDto(Guid Id, int Sequence, string Key, string Title, Guid ProjectId, string ProjectName, string ProjectColor,
    string StateName, string StateColor, string StateGroup, string? KindName, string Priority,
    DateOnly? StartDate, DateOnly? DueDate, bool IsDraft, List<ItemUser> Assignees, DateTimeOffset UpdatedAt,
    DateTimeOffset CreatedAt = default, DateTimeOffset? CompletedAt = null);
public sealed record WorkspaceViewRequest(string? Name = null, string? FiltersJson = null, string? DisplayJson = null, bool? IsShared = null);

public sealed partial class WorkModule
{
    public void MapWorkspaceEndpoints(IEndpointRouteBuilder root)
    {
        var g = root.MapGroup("/api/v1/workspaces/{slug}").WithTags("WorkspaceItems").RequireAuthorization();

        // ---------- công việc liên dự án: duyệt + lọc trên mọi project user đọc được ----------
        g.MapGet("/items", async (string slug, ICurrentUser me, TwDbContext db, CancellationToken ct,
            Guid? projectId, Guid? stateId, Guid? sprintId, Guid? kindId, Guid? assigneeId, Guid? labelId, Guid? teamId,
            string? priority, string? stateGroup, string? q, bool? includeSubtasks,
            string? sort, bool? sortDesc, int? page, int? pageSize) =>
        {
            var uid = me.RequiredUserId;
            var (ws, wsm) = await WsAccess.RequireAsync(db, slug, uid, WsRole.Guest, ct);
            var readable = await ProjectAccess.ReadableProjectIdsAsync(db, ws.Id, uid, wsm.Role, ct);
            if (projectId is not null)
            {
                if (!readable.Contains(projectId.Value)) throw ApiException.Forbidden();
                readable = [projectId.Value];
            }
            var query = BuildItemQuery(db, readable, stateId, sprintId, kindId, assigneeId, labelId, teamId, priority, stateGroup, q, includeSubtasks);
            var total = await query.CountAsync(ct);
            var desc = sortDesc == true;
            query = sort switch
            {
                "due" => desc ? query.OrderByDescending(i => i.DueDate == null).ThenByDescending(i => i.DueDate) : query.OrderBy(i => i.DueDate == null).ThenBy(i => i.DueDate),
                "priority" => desc ? query.OrderBy(i => i.Priority) : query.OrderByDescending(i => i.Priority),
                "created" => desc ? query.OrderBy(i => i.CreatedAt) : query.OrderByDescending(i => i.CreatedAt),
                "title" => desc ? query.OrderByDescending(i => i.Title) : query.OrderBy(i => i.Title),
                _ => desc ? query.OrderBy(i => i.UpdatedAt) : query.OrderByDescending(i => i.UpdatedAt),
            };
            var size = pageSize is null or < 1 or > 200 ? 100 : pageSize.Value;
            var pg = page is null or < 1 ? 1 : page.Value;
            var rows = await query.Skip((pg - 1) * size).Take(size).ToListAsync(ct);
            return TypedResults.Ok(new PagedResult<WsItemDto>(await ToWsItemDtos(rows, db, ct), total, pg, size));
        });

        // ---------- export theo bộ lọc: XLSX hoặc JSON ----------
        g.MapGet("/items/export", async (string slug, string? format, ICurrentUser me, TwDbContext db, CancellationToken ct,
            Guid? projectId, Guid? stateId, Guid? sprintId, Guid? kindId, Guid? assigneeId, Guid? labelId, Guid? teamId,
            string? priority, string? stateGroup, string? q, bool? includeSubtasks) =>
        {
            var uid = me.RequiredUserId;
            var (ws, wsm) = await WsAccess.RequireAsync(db, slug, uid, WsRole.Guest, ct);
            var readable = await ProjectAccess.ReadableProjectIdsAsync(db, ws.Id, uid, wsm.Role, ct);
            if (projectId is not null)
            {
                if (!readable.Contains(projectId.Value)) throw ApiException.Forbidden();
                readable = [projectId.Value];
            }
            var rows = await BuildItemQuery(db, readable, stateId, sprintId, kindId, assigneeId, labelId, teamId, priority, stateGroup, q, includeSubtasks)
                .OrderBy(i => i.ProjectId).ThenBy(i => i.Sequence).Take(5000).ToListAsync(ct);
            var items = await ToWsItemDtos(rows, db, ct);
            if (string.Equals(format, "xlsx", StringComparison.OrdinalIgnoreCase))
            {
                var bytes = XlsxWriter.Write(
                    ["Mã", "Tiêu đề", "Dự án", "Trạng thái", "Nhóm trạng thái", "Loại", "Ưu tiên", "Người được giao", "Bắt đầu", "Hạn", "Cập nhật"],
                    items.Select(i => new string?[]
                    {
                        i.Key, i.Title, i.ProjectName, i.StateName, i.StateGroup, i.KindName ?? "", i.Priority,
                        string.Join(", ", i.Assignees.Select(a => a.DisplayName)),
                        i.StartDate?.ToString("yyyy-MM-dd"), i.DueDate?.ToString("yyyy-MM-dd"), i.UpdatedAt.ToString("yyyy-MM-dd HH:mm"),
                    }).ToList());
                return Results.File(bytes, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", $"cong-viec-{slug}-{DateTime.UtcNow:yyyyMMdd}.xlsx");
            }
            return Results.File(Encoding.UTF8.GetBytes(JsonSerializer.Serialize(items,
                    new JsonSerializerOptions { WriteIndented = true, PropertyNamingPolicy = JsonNamingPolicy.CamelCase })),
                "application/json", $"cong-viec-{slug}-{DateTime.UtcNow:yyyyMMdd}.json");
        });

        // ---------- views cấp workspace (ProjectId = null) ----------
        g.MapGet("/views", async (string slug, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var uid = me.RequiredUserId;
            var (ws, _) = await WsAccess.RequireAsync(db, slug, uid, WsRole.Guest, ct);
            var rows = await db.Set<SavedView>().Where(x => x.WorkspaceId == ws.Id && x.ProjectId == null && (x.IsShared || x.OwnerId == uid))
                .OrderBy(x => x.Position).ToListAsync(ct);
            return TypedResults.Ok(rows.Select(x => new ViewDto(x.Id, x.ProjectId, x.Name, x.FiltersJson, x.DisplayJson, x.IsShared, x.Position)));
        });

        g.MapPost("/views", async (string slug, WorkspaceViewRequest r, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var uid = me.RequiredUserId;
            var (ws, _) = await WsAccess.RequireAsync(db, slug, uid, WsRole.Member, ct);
            new Validation().Required(r.Name, "name", "Tên view", 80, 1).ThrowIfInvalid();
            var max = await db.Set<SavedView>().Where(x => x.WorkspaceId == ws.Id && x.ProjectId == null).MaxAsync(x => (double?)x.Position, ct) ?? 0;
            var vw = new SavedView { WorkspaceId = ws.Id, ProjectId = null, Name = r.Name!.Trim(), FiltersJson = r.FiltersJson ?? "{}", DisplayJson = r.DisplayJson ?? "{}", IsShared = r.IsShared == true, OwnerId = uid, Position = max + 1000 };
            db.Add(vw);
            await db.SaveChangesAsync(ct);
            return TypedResults.Created("", new ViewDto(vw.Id, vw.ProjectId, vw.Name, vw.FiltersJson, vw.DisplayJson, vw.IsShared, vw.Position));
        });

        g.MapPatch("/views/{vid:guid}", async (string slug, Guid vid, WorkspaceViewRequest r, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var uid = me.RequiredUserId;
            var (ws, _) = await WsAccess.RequireAsync(db, slug, uid, WsRole.Member, ct);
            var vw = await db.Set<SavedView>().FirstOrDefaultAsync(x => x.Id == vid && x.WorkspaceId == ws.Id && x.ProjectId == null, ct) ?? throw ApiException.NotFound();
            if (vw.OwnerId != uid) throw ApiException.Forbidden("Chỉ chủ view mới được sửa.");
            if (r.Name is not null) { new Validation().Required(r.Name, "name", "Tên view", 80, 1).ThrowIfInvalid(); vw.Name = r.Name.Trim(); }
            if (r.FiltersJson is not null) vw.FiltersJson = r.FiltersJson;
            if (r.DisplayJson is not null) vw.DisplayJson = r.DisplayJson;
            if (r.IsShared is not null) vw.IsShared = r.IsShared.Value;
            await db.SaveChangesAsync(ct);
            return TypedResults.NoContent();
        });

        g.MapDelete("/views/{vid:guid}", async (string slug, Guid vid, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var uid = me.RequiredUserId;
            var (ws, _) = await WsAccess.RequireAsync(db, slug, uid, WsRole.Member, ct);
            var vw = await db.Set<SavedView>().FirstOrDefaultAsync(x => x.Id == vid && x.WorkspaceId == ws.Id && x.ProjectId == null, ct) ?? throw ApiException.NotFound();
            if (vw.OwnerId != uid) throw ApiException.Forbidden("Chỉ chủ view mới được xóa.");
            vw.DeletedAt = DateTimeOffset.UtcNow;
            await db.SaveChangesAsync(ct);
            return TypedResults.NoContent();
        });
    }

    private static IQueryable<WorkItem> BuildItemQuery(TwDbContext db, HashSet<Guid> projectIds,
        Guid? stateId, Guid? sprintId, Guid? kindId, Guid? assigneeId, Guid? labelId, Guid? teamId,
        string? priority, string? stateGroup, string? q, bool? includeSubtasks)
    {
        var query = db.Set<WorkItem>().Where(i => projectIds.Contains(i.ProjectId) && i.ArchivedAt == null && !i.IsDraft);
        if (includeSubtasks != true) query = query.Where(i => i.ParentId == null);
        if (stateId is not null) query = query.Where(i => i.StateId == stateId);
        if (sprintId is not null) query = query.Where(i => i.SprintId == sprintId);
        if (teamId is not null) query = query.Where(i => i.TeamId == teamId);
        if (kindId is not null) query = query.Where(i => i.KindId == kindId);
        if (Enum.TryParse<Priority>(priority, true, out var pr)) query = query.Where(i => i.Priority == pr);
        if (!string.IsNullOrWhiteSpace(q)) { var t = q.Trim().ToLower(); query = query.Where(i => i.Title.ToLower().Contains(t) || i.DescriptionText.ToLower().Contains(t)); }
        if (stateGroup is not null && Enum.TryParse<StateGroup>(stateGroup, true, out var sgr))
        {
            var sids = db.Set<WorkflowState>().Where(s => projectIds.Contains(s.ProjectId) && s.Group == sgr).Select(s => s.Id);
            query = query.Where(i => sids.Contains(i.StateId));
        }
        if (assigneeId is not null) { var ids = db.Set<WorkItemAssignee>().Where(a => a.UserId == assigneeId).Select(a => a.ItemId); query = query.Where(i => ids.Contains(i.Id)); }
        if (labelId is not null) { var ids = db.Set<WorkItemLabel>().Where(l => l.LabelId == labelId).Select(l => l.ItemId); query = query.Where(i => ids.Contains(i.Id)); }
        return query;
    }

    private static async Task<List<WsItemDto>> ToWsItemDtos(List<WorkItem> rows, TwDbContext db, CancellationToken ct)
    {
        if (rows.Count == 0) return [];
        var ids = rows.Select(r => r.Id).ToList();
        var projects = await db.Set<Project>().Where(p => rows.Select(r => r.ProjectId).Contains(p.Id)).ToDictionaryAsync(p => p.Id, ct);
        var states = await db.Set<WorkflowState>().Where(s => rows.Select(r => r.StateId).Contains(s.Id)).ToDictionaryAsync(s => s.Id, ct);
        var kinds = await db.Set<ItemKind>().Where(k => rows.Select(r => r.KindId).Contains(k.Id)).ToDictionaryAsync(k => k.Id, ct);
        var assignees = await db.Set<WorkItemAssignee>().Where(a => ids.Contains(a.ItemId)).ToListAsync(ct);
        var users = await db.Set<Modules.Identity.User>().Where(u => assignees.Select(a => a.UserId).Contains(u.Id)).ToDictionaryAsync(u => u.Id, ct);
        return rows.Select(i =>
        {
            var p = projects.GetValueOrDefault(i.ProjectId);
            var st = states.GetValueOrDefault(i.StateId);
            return new WsItemDto(i.Id, i.Sequence, (p?.Key ?? "?") + "-" + i.Sequence, i.Title, i.ProjectId, p?.Name ?? "?", p?.Color ?? "#8a8f98",
                st?.Name ?? "?", st?.Color ?? "#8a8f98", st?.Group.ToString() ?? "Unstarted",
                i.KindId is not null && kinds.TryGetValue(i.KindId.Value, out var k) ? k.Name : null,
                i.Priority.ToString(), i.StartDate, i.DueDate, i.IsDraft,
                assignees.Where(a => a.ItemId == i.Id && users.ContainsKey(a.UserId)).Select(a => new ItemUser(a.UserId, users[a.UserId].DisplayName, users[a.UserId].AvatarUrl)).ToList(),
                i.UpdatedAt, i.CreatedAt, i.CompletedAt);
        }).ToList();
    }
}

/// <summary>Sinh file .xlsx thật (OpenXML, inline strings) — không phụ thuộc thư viện ngoài.</summary>
public static class XlsxWriter
{
    public static byte[] Write(string[] headers, List<string?[]> rows)
    {
        var esc = (string? s) => System.Security.SecurityElement.Escape(s ?? "");
        var sb = new StringBuilder("""<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>""");
        void Row(int r, string?[] cells)
        {
            sb.Append($"<row r=\"{r}\">");
            for (var c = 0; c < cells.Length; c++)
            {
                var col = ColumnName(c + 1);
                sb.Append($"<c r=\"{col}{r}\" t=\"inlineStr\"><is><t xml:space=\"preserve\">{esc(cells[c])}</t></is></c>");
            }
            sb.Append("</row>");
        }
        Row(1, headers);
        for (var i = 0; i < rows.Count; i++) Row(i + 2, rows[i]);
        sb.Append("</sheetData></worksheet>");

        using var ms = new MemoryStream();
        using (var zip = new ZipArchive(ms, ZipArchiveMode.Create, true))
        {
            Add(zip, "[Content_Types].xml", """<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>""");
            Add(zip, "_rels/.rels", """<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>""");
            Add(zip, "xl/workbook.xml", """<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Cong viec" sheetId="1" r:id="rId1"/></sheets></workbook>""");
            Add(zip, "xl/_rels/workbook.xml.rels", """<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>""");
            Add(zip, "xl/worksheets/sheet1.xml", sb.ToString());
        }
        return ms.ToArray();

        static void Add(ZipArchive zip, string name, string content)
        {
            var e = zip.CreateEntry(name);
            using var s = new StreamWriter(e.Open());
            s.Write(content);
        }
        static string ColumnName(int n) { var s = ""; while (n > 0) { n--; s = (char)('A' + n % 26) + s; n /= 26; } return s; }
    }
}
