using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;
using TeamWorkspace.Modules.Workspaces;
using TeamWorkspace.SharedKernel;

namespace TeamWorkspace.Modules.Work;

public sealed record SprintTransferResponse(int Moved);
public sealed record BurndownDayResponse(DateOnly Date, double Ideal, double IdealPoints, int? Remaining, int? RemainingPoints);
public sealed record BurndownResponse(int Total, int TotalPoints, int Completed, DateOnly Start, DateOnly End, List<BurndownDayResponse> Days);
public sealed record ProjectRelationResponse(Guid Id, Guid ItemId, Guid OtherItemId, string Type);
public sealed record ProjectCreateRequest(string Name, string Key, bool IsPrivate = false, string? Description = null, string? Icon = null, string? Color = null, Guid? LeadId = null, Guid? TemplateId = null, string? Kind = null);
public sealed record ProjectUpdateRequest(string? Name = null, string? Description = null, string? Icon = null, string? Color = null, string? CoverUrl = null, Guid? LeadId = null, bool? IsPrivate = null, bool? CyclesEnabled = null, bool? ModulesEnabled = null, bool? PagesEnabled = null, bool? ViewsEnabled = null, bool? IntakeEnabled = null, bool? RequireApprovalToComplete = null, string? EstimateScale = null);
public sealed record StateRequest(string? Name = null, string? Color = null, string? Group = null);
public sealed record StateReorderRequest(List<Guid> OrderedIds);
public sealed record LabelRequest(string Name, string Color);
public sealed record KindRequest(string Name, string? Icon = null, string? Color = null);
public sealed record KindUpdateRequest(string? Name = null, string? Icon = null, string? Color = null, bool? IsDefault = null);
public sealed record SprintRequest(string Name, string? Description = null, DateOnly? StartDate = null, DateOnly? EndDate = null);
public sealed record SprintItemsRequest(List<Guid> Add, List<Guid> Remove);
public sealed record SprintTransferRequest(Guid TargetSprintId, bool MoveIncompleteOnly = false);
public sealed record ModuleRequest(string? Name = null, string? Description = null, string? Status = null, DateOnly? StartDate = null, DateOnly? TargetDate = null, Guid? LeadId = null);
public sealed record ModuleItemsRequest(List<Guid> Add, List<Guid> Remove);
public sealed record ModuleLinkRequest(string Title, string Url);
public sealed record ProjectMemberAddRequest(Guid UserId, string? Role = null);
public sealed record ViewRequest(string Name, string FiltersJson, string DisplayJson, bool IsShared);

public sealed record ProjectDto(Guid Id, string Name, string Key, string Description, string? CoverUrl, string Icon, string Color,
    bool IsPrivate, Guid? LeadId, string? LeadName, DateTimeOffset? ArchivedAt, bool CyclesEnabled, bool ModulesEnabled, bool PagesEnabled,
    bool ViewsEnabled, bool IntakeEnabled, bool RequireApprovalToComplete, string EstimateScale, string Kind, int MemberCount, int ItemCount, string MyRole, bool IsFavorite, DateTimeOffset CreatedAt);
public sealed record StateDto(Guid Id, string Name, string Color, string Group, int Position, bool IsDefault);
public sealed record LabelDto(Guid Id, string Name, string Color);
public sealed record KindDto(Guid Id, string Name, string Icon, string Color, bool IsDefault);
public sealed record SprintDto(Guid Id, string Name, string Description, DateOnly? StartDate, DateOnly? EndDate, int Position,
    bool Archived, int TotalItems, int DoneItems, DateTimeOffset CreatedAt);
public sealed record ModuleDto(Guid Id, string Name, string Description, string Status, DateOnly? StartDate, DateOnly? TargetDate,
    Guid? LeadId, string? LeadName, bool Archived, int TotalItems, int DoneItems, List<ModuleLinkDto> Links, DateTimeOffset CreatedAt);
public sealed record ModuleLinkDto(Guid Id, string Title, string Url);
public sealed record ModuleItemDto(Guid Id, string Key, string Title, Guid StateId, string StateName, string StateColor, string StateGroup, string Priority, DateOnly? DueDate = null);
public sealed record ViewDto(Guid Id, Guid? ProjectId, string Name, string FiltersJson, string DisplayJson, bool IsShared, double Position);

public sealed partial class WorkModule
{
    public void MapProjectEndpoints(IEndpointRouteBuilder root)
    {
        var g = root.MapGroup("/api/v1/workspaces/{slug}/projects").WithTags("Projects").RequireAuthorization();

        // ---------- projects ----------
        g.MapPost("/", async (string slug, ProjectCreateRequest r, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var uid = me.RequiredUserId;
            var (ws, wsm) = await WsAccess.RequireAsync(db, slug, uid, WsRole.Member, ct);
            var v = new Validation().Required(r.Name, "name", "Tên project", 120, 2);
            var key = (r.Key ?? "").Trim().ToUpperInvariant();
            if (key.Length is < 2 or > 6 || key.Any(c => c is < 'A' or > 'Z')) v.Add("key", "Mã project gồm 2–6 chữ cái in hoa (VD: WEB).");
            if (await db.Set<Project>().AnyAsync(p => p.WorkspaceId == ws.Id && p.Key == key, ct)) v.Add("key", "Mã project đã tồn tại trong workspace.");
            v.ThrowIfInvalid();

            var p = new Project
            {
                WorkspaceId = ws.Id, Name = r.Name.Trim(), Key = key, Description = r.Description?.Trim() ?? "",
                Icon = r.Icon ?? "folder", Color = r.Color ?? "#ab1f24",
                Network = r.IsPrivate ? ProjectNetwork.Private : ProjectNetwork.Workspace, LeadId = r.LeadId,
                Kind = Enum.TryParse<ProjectKind>(r.Kind, true, out var pk) ? pk : ProjectKind.Software,
            };
            db.Add(p);
            db.Add(new ProjectMember { ProjectId = p.Id, WorkspaceId = ws.Id, UserId = uid, Role = ProjectRole.Lead, AddedBy = uid });

            // mẫu project (nếu có) thay thế bộ states/kinds/labels mặc định
            var tpl = r.TemplateId is null ? null
                : await db.Set<WorkTemplate>().FirstOrDefaultAsync(t => t.Id == r.TemplateId && t.Scope == TemplateScope.Project && t.WorkspaceId == ws.Id, ct)
                    ?? throw ApiException.BadRequest("Mẫu project không tồn tại.");
            System.Text.Json.JsonElement? tplRoot = null;
            if (tpl is not null)
            {
                try { tplRoot = System.Text.Json.JsonDocument.Parse(tpl.PayloadJson).RootElement.Clone(); } catch (System.Text.Json.JsonException) { }
            }

            var states = tplRoot is { } tr && tr.TryGetProperty("states", out var sts) && sts.ValueKind == System.Text.Json.JsonValueKind.Array && sts.GetArrayLength() > 0
                ? sts.EnumerateArray().Select(s => (
                    s.TryGetProperty("name", out var n) ? n.GetString() ?? "" : "",
                    s.TryGetProperty("color", out var c) ? c.GetString() ?? "#8a8f98" : "#8a8f98",
                    s.TryGetProperty("group", out var gr) && Enum.TryParse<StateGroup>(gr.GetString(), true, out var gg) ? gg : StateGroup.Unstarted,
                    s.TryGetProperty("isDefault", out var d) && d.ValueKind == System.Text.Json.JsonValueKind.True))
                    .Where(s => s.Item1.Length > 0).ToList()
                : [("Backlog", "#8a8f98", StateGroup.Backlog, false), ("Chưa làm", "#e5484d", StateGroup.Unstarted, true),
                    ("Đang làm", "#f5a524", StateGroup.Started, false), ("Hoàn thành", "#00c292", StateGroup.Completed, false), ("Đã hủy", "#46505c", StateGroup.Cancelled, false)];
            for (var i = 0; i < states.Count; i++)
                db.Add(new WorkflowState { ProjectId = p.Id, WorkspaceId = ws.Id, Name = states[i].Item1, Color = states[i].Item2, Group = states[i].Item3, Position = i * 1000, IsDefault = states[i].Item4 });

            var kindList = tplRoot is { } tr2 && tr2.TryGetProperty("kinds", out var ks) && ks.ValueKind == System.Text.Json.JsonValueKind.Array && ks.GetArrayLength() > 0
                ? ks.EnumerateArray().Select(k => (
                    k.TryGetProperty("name", out var n) ? n.GetString() ?? "" : "",
                    k.TryGetProperty("icon", out var ic) ? ic.GetString() ?? "task" : "task",
                    k.TryGetProperty("color", out var c) ? c.GetString() ?? "#46505c" : "#46505c",
                    k.TryGetProperty("isDefault", out var d) && d.ValueKind == System.Text.Json.JsonValueKind.True))
                    .Where(k => k.Item1.Length > 0).ToList()
                : [("Công việc", "task", "#46505c", true), ("Lỗi", "bug", "#e5484d", false), ("Tính năng", "sparkle", "#f5a524", false), ("Cải tiến", "trend", "#00c292", false), ("Epic", "layers", "#7c5cbf", false)];
            foreach (var k in kindList)
                db.Add(new ItemKind { ProjectId = p.Id, Name = k.Item1, Icon = k.Item2, Color = k.Item3, IsDefault = k.Item4 });

            if (tplRoot is { } tr3 && tr3.TryGetProperty("labels", out var lbs) && lbs.ValueKind == System.Text.Json.JsonValueKind.Array)
                foreach (var l in lbs.EnumerateArray())
                {
                    var ln = l.TryGetProperty("name", out var n) ? n.GetString() : null;
                    if (!string.IsNullOrWhiteSpace(ln))
                        db.Add(new Label { ProjectId = p.Id, Name = ln.Trim(), Color = l.TryGetProperty("color", out var c) ? c.GetString() ?? "#ab1f24" : "#ab1f24" });
                }

            await db.SaveChangesAsync(ct);
            return TypedResults.Created("", await ToDto(p, uid, db, ct));
        });

        g.MapGet("/", async (string slug, bool? includeArchived, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var uid = me.RequiredUserId;
            var (ws, wsm) = await WsAccess.RequireAsync(db, slug, uid, WsRole.Guest, ct);
            var myProjects = await db.Set<ProjectMember>().Where(m => m.UserId == uid).Select(m => m.ProjectId).ToListAsync(ct);
            var wsAdmin = wsm.Role is WsRole.Owner or WsRole.Admin;
            var q = db.Set<Project>().Where(p => p.WorkspaceId == ws.Id);
            if (includeArchived != true) q = q.Where(p => p.ArchivedAt == null);
            var list = await q.OrderBy(p => p.Name).ToListAsync(ct);
            var result = new List<ProjectDto>();
            foreach (var p in list)
            {
                if (p.Network == ProjectNetwork.Private && !myProjects.Contains(p.Id) && !wsAdmin) continue;
                result.Add(await ToDto(p, uid, db, ct));
            }
            return TypedResults.Ok(result);
        });

        g.MapGet("/{pid:guid}", async (string slug, Guid pid, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var (_, p, _, _) = await ProjectAccess.RequireReadAsync(db, slug, pid, me.RequiredUserId, ct);
            return TypedResults.Ok(await ToDto(p, me.RequiredUserId, db, ct));
        });

        g.MapPatch("/{pid:guid}", async (string slug, Guid pid, ProjectUpdateRequest r, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var (_, p) = await ProjectAccess.RequireAdminAsync(db, slug, pid, me.RequiredUserId, ct);
            if (r.Name is not null) { new Validation().Required(r.Name, "name", "Tên project", 120, 2).ThrowIfInvalid(); p.Name = r.Name.Trim(); }
            if (r.Description is not null) p.Description = r.Description;
            if (r.Icon is not null) p.Icon = r.Icon;
            if (r.Color is not null) p.Color = r.Color;
            if (r.CoverUrl is not null) p.CoverUrl = string.IsNullOrEmpty(r.CoverUrl) ? null : r.CoverUrl;
            if (r.LeadId is not null) p.LeadId = r.LeadId == Guid.Empty ? null : r.LeadId;
            if (r.IsPrivate is not null) p.Network = r.IsPrivate.Value ? ProjectNetwork.Private : ProjectNetwork.Workspace;
            if (r.CyclesEnabled is not null) p.CyclesEnabled = r.CyclesEnabled.Value;
            if (r.ModulesEnabled is not null) p.ModulesEnabled = r.ModulesEnabled.Value;
            if (r.PagesEnabled is not null) p.PagesEnabled = r.PagesEnabled.Value;
            if (r.ViewsEnabled is not null) p.ViewsEnabled = r.ViewsEnabled.Value;
            if (r.IntakeEnabled is not null) p.IntakeEnabled = r.IntakeEnabled.Value;
            if (r.RequireApprovalToComplete is not null) p.RequireApprovalToComplete = r.RequireApprovalToComplete.Value;
            if (r.EstimateScale is not null && Enum.TryParse<EstimateScale>(r.EstimateScale, true, out var es)) p.EstimateScale = es;
            await db.SaveChangesAsync(ct);
            return TypedResults.Ok(await ToDto(p, me.RequiredUserId, db, ct));
        });

        g.MapDelete("/{pid:guid}", async (string slug, Guid pid, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var (_, p) = await ProjectAccess.RequireAdminAsync(db, slug, pid, me.RequiredUserId, ct);
            p.DeletedAt = DateTimeOffset.UtcNow;
            await db.SaveChangesAsync(ct);
            return TypedResults.NoContent();
        });

        g.MapPost("/{pid:guid}/archive", async (string slug, Guid pid, bool? restore, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var (_, p) = await ProjectAccess.RequireAdminAsync(db, slug, pid, me.RequiredUserId, ct);
            p.ArchivedAt = restore == true ? null : DateTimeOffset.UtcNow;
            await db.SaveChangesAsync(ct);
            return TypedResults.Ok(new ArchivedStateResponse(p.ArchivedAt is not null));
        });

        g.MapPost("/{pid:guid}/duplicate", async (string slug, Guid pid, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var uid = me.RequiredUserId;
            var (_, src, _, _) = await ProjectAccess.RequireReadAsync(db, slug, pid, uid, ct);
            var key = src.Key + "C";
            for (var i = 2; await db.Set<Project>().AnyAsync(p => p.WorkspaceId == src.WorkspaceId && p.Key == key, ct) && i < 99; i++)
                key = src.Key[..Math.Min(4, src.Key.Length)] + i;
            var copy = new Project
            {
                WorkspaceId = src.WorkspaceId, Name = src.Name + " (bản sao)", Key = key, Description = src.Description,
                Icon = src.Icon, Color = src.Color, Network = src.Network,
                CyclesEnabled = src.CyclesEnabled, ModulesEnabled = src.ModulesEnabled, PagesEnabled = src.PagesEnabled,
                ViewsEnabled = src.ViewsEnabled, IntakeEnabled = src.IntakeEnabled, EstimateScale = src.EstimateScale,
            };
            db.Add(copy);
            db.Add(new ProjectMember { ProjectId = copy.Id, WorkspaceId = src.WorkspaceId, UserId = uid, Role = ProjectRole.Lead, AddedBy = uid });
            var states = await db.Set<WorkflowState>().Where(s => s.ProjectId == pid).OrderBy(s => s.Position).ToListAsync(ct);
            var kinds = await db.Set<ItemKind>().Where(k => k.ProjectId == pid).ToListAsync(ct);
            var labels = await db.Set<Label>().Where(l => l.ProjectId == pid).ToListAsync(ct);
            foreach (var s in states) db.Add(new WorkflowState { ProjectId = copy.Id, WorkspaceId = src.WorkspaceId, Name = s.Name, Color = s.Color, Group = s.Group, Position = s.Position, IsDefault = s.IsDefault });
            foreach (var k in kinds) db.Add(new ItemKind { ProjectId = copy.Id, Name = k.Name, Icon = k.Icon, Color = k.Color, IsDefault = k.IsDefault });
            foreach (var l in labels) db.Add(new Label { ProjectId = copy.Id, Name = l.Name, Color = l.Color });
            await db.SaveChangesAsync(ct);
            return TypedResults.Created("", await ToDto(copy, uid, db, ct));
        });

        // ---------- project members ----------
        g.MapGet("/{pid:guid}/members", async (string slug, Guid pid, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var (_, p, _, _) = await ProjectAccess.RequireReadAsync(db, slug, pid, me.RequiredUserId, ct);
            var rows = await (from m in db.Set<ProjectMember>().Where(x => x.ProjectId == p.Id)
                              join u in db.Set<Modules.Identity.User>() on m.UserId equals u.Id
                              orderby m.Role descending, u.DisplayName
                              select new Modules.Workspaces.MemberInfo(m.Id, u.Id, u.DisplayName, u.Email, u.AvatarUrl, m.Role.ToString(), m.CreatedAt)).ToListAsync(ct);
            return TypedResults.Ok(rows);
        });

        g.MapPost("/{pid:guid}/members", async (string slug, Guid pid, ProjectMemberAddRequest r, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var (ws, p) = await ProjectAccess.RequireAdminAsync(db, slug, pid, me.RequiredUserId, ct);
            if (!await db.Set<WorkspaceMember>().AnyAsync(m => m.WorkspaceId == ws.Id && m.UserId == r.UserId, ct))
                throw ApiException.BadRequest("Người dùng phải là thành viên workspace trước.");
            if (await db.Set<ProjectMember>().AnyAsync(m => m.ProjectId == p.Id && m.UserId == r.UserId, ct))
                throw ApiException.Conflict("Người dùng đã là thành viên project.");
            if (!Enum.TryParse<ProjectRole>(r.Role, true, out var role)) role = ProjectRole.Member;
            db.Add(new ProjectMember { ProjectId = p.Id, WorkspaceId = ws.Id, UserId = r.UserId, Role = role, AddedBy = me.RequiredUserId });
            await db.SaveChangesAsync(ct);
            return TypedResults.NoContent();
        });

        g.MapPatch("/{pid:guid}/members/{userId:guid}", async (string slug, Guid pid, Guid userId, Modules.Workspaces.MemberRoleRequest r, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var (_, p) = await ProjectAccess.RequireAdminAsync(db, slug, pid, me.RequiredUserId, ct);
            var m = await db.Set<ProjectMember>().FirstOrDefaultAsync(x => x.ProjectId == p.Id && x.UserId == userId, ct) ?? throw ApiException.NotFound();
            if (!Enum.TryParse<ProjectRole>(r.Role, true, out var role)) throw ApiException.BadRequest("Vai trò không hợp lệ.", "role");
            m.Role = role;
            await db.SaveChangesAsync(ct);
            return TypedResults.NoContent();
        });

        g.MapDelete("/{pid:guid}/members/{userId:guid}", async (string slug, Guid pid, Guid userId, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var (_, p) = await ProjectAccess.RequireAdminAsync(db, slug, pid, me.RequiredUserId, ct);
            var m = await db.Set<ProjectMember>().FirstOrDefaultAsync(x => x.ProjectId == p.Id && x.UserId == userId, ct) ?? throw ApiException.NotFound();
            m.DeletedAt = DateTimeOffset.UtcNow;
            await db.SaveChangesAsync(ct);
            return TypedResults.NoContent();
        });

        g.MapPost("/{pid:guid}/leave", async (string slug, Guid pid, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var uid = me.RequiredUserId;
            var (_, p, _, _) = await ProjectAccess.RequireReadAsync(db, slug, pid, uid, ct);
            var m = await db.Set<ProjectMember>().FirstOrDefaultAsync(x => x.ProjectId == p.Id && x.UserId == uid, ct) ?? throw ApiException.NotFound();
            if (m.Role == ProjectRole.Lead && await db.Set<ProjectMember>().CountAsync(x => x.ProjectId == p.Id && x.Role == ProjectRole.Lead, ct) == 1)
                throw ApiException.BadRequest("Bạn là quản trị viên cuối cùng. Hãy chỉ định quản trị viên khác trước khi rời.");
            m.DeletedAt = DateTimeOffset.UtcNow;
            await db.SaveChangesAsync(ct);
            return TypedResults.NoContent();
        });

        // tự tham gia project công khai trong workspace (project riêng tư phải được mời)
        g.MapPost("/{pid:guid}/join", async (string slug, Guid pid, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var uid = me.RequiredUserId;
            var (ws, p, wsm, pm) = await ProjectAccess.RequireReadAsync(db, slug, pid, uid, ct);
            if (pm is not null) return TypedResults.NoContent();
            if (p.ArchivedAt is not null) throw ApiException.BadRequest("Project đã lưu trữ, không thể tham gia.");
            var wsAdmin = wsm.Role is WsRole.Owner or WsRole.Admin;
            if (p.Network == ProjectNetwork.Private && !wsAdmin) throw ApiException.Forbidden("Project riêng tư — cần quản trị viên mời.");
            db.Add(new ProjectMember { ProjectId = p.Id, WorkspaceId = ws.Id, UserId = uid, Role = wsm.Role == WsRole.Guest ? ProjectRole.Viewer : ProjectRole.Member, AddedBy = uid });
            await db.SaveChangesAsync(ct);
            return TypedResults.NoContent();
        });

        // ---------- states ----------
        g.MapGet("/{pid:guid}/states", async (string slug, Guid pid, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var (_, p, _, _) = await ProjectAccess.RequireReadAsync(db, slug, pid, me.RequiredUserId, ct);
            var rows = await db.Set<WorkflowState>().Where(s => s.ProjectId == p.Id).OrderBy(s => s.Position).ToListAsync(ct);
            return TypedResults.Ok(rows.Select(s => new StateDto(s.Id, s.Name, s.Color, s.Group.ToString(), s.Position, s.IsDefault)));
        });

        g.MapPost("/{pid:guid}/states", async (string slug, Guid pid, StateRequest r, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var (_, p) = await ProjectAccess.RequireAdminAsync(db, slug, pid, me.RequiredUserId, ct);
            new Validation().Required(r.Name, "name", "Tên trạng thái", 60, 1).ThrowIfInvalid();
            if (!Enum.TryParse<StateGroup>(r.Group ?? "Unstarted", true, out var gr)) gr = StateGroup.Unstarted;
            var max = await db.Set<WorkflowState>().Where(s => s.ProjectId == p.Id).MaxAsync(s => (int?)s.Position, ct) ?? 0;
            var s = new WorkflowState { ProjectId = p.Id, WorkspaceId = p.WorkspaceId, Name = r.Name!.Trim(), Color = r.Color ?? "#8a8f98", Group = gr, Position = max + 1000 };
            db.Add(s);
            await db.SaveChangesAsync(ct);
            return TypedResults.Created("", new StateDto(s.Id, s.Name, s.Color, s.Group.ToString(), s.Position, s.IsDefault));
        });

        g.MapPatch("/{pid:guid}/states/{sid:guid}", async (string slug, Guid pid, Guid sid, StateRequest r, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var (_, p) = await ProjectAccess.RequireAdminAsync(db, slug, pid, me.RequiredUserId, ct);
            var s = await db.Set<WorkflowState>().FirstOrDefaultAsync(x => x.Id == sid && x.ProjectId == p.Id, ct) ?? throw ApiException.NotFound();
            if (r.Name is not null) s.Name = r.Name.Trim();
            if (r.Color is not null) s.Color = r.Color;
            if (r.Group is not null && Enum.TryParse<StateGroup>(r.Group, true, out var gr)) s.Group = gr;
            await db.SaveChangesAsync(ct);
            return TypedResults.NoContent();
        });

        g.MapPost("/{pid:guid}/states/reorder", async (string slug, Guid pid, StateReorderRequest r, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var (_, p) = await ProjectAccess.RequireAdminAsync(db, slug, pid, me.RequiredUserId, ct);
            var states = await db.Set<WorkflowState>().Where(s => s.ProjectId == p.Id).ToListAsync(ct);
            for (var i = 0; i < r.OrderedIds.Count; i++)
            {
                var s = states.FirstOrDefault(x => x.Id == r.OrderedIds[i]);
                if (s is not null) s.Position = i * 1000;
            }
            await db.SaveChangesAsync(ct);
            return TypedResults.NoContent();
        });

        g.MapPost("/{pid:guid}/states/{sid:guid}/default", async (string slug, Guid pid, Guid sid, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var (_, p) = await ProjectAccess.RequireAdminAsync(db, slug, pid, me.RequiredUserId, ct);
            var states = await db.Set<WorkflowState>().Where(s => s.ProjectId == p.Id).ToListAsync(ct);
            foreach (var s in states) s.IsDefault = s.Id == sid;
            await db.SaveChangesAsync(ct);
            return TypedResults.NoContent();
        });

        g.MapDelete("/{pid:guid}/states/{sid:guid}", async (string slug, Guid pid, Guid sid, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var (_, p) = await ProjectAccess.RequireAdminAsync(db, slug, pid, me.RequiredUserId, ct);
            var s = await db.Set<WorkflowState>().FirstOrDefaultAsync(x => x.Id == sid && x.ProjectId == p.Id, ct) ?? throw ApiException.NotFound();
            if (await db.Set<WorkItem>().AnyAsync(i => i.StateId == sid, ct))
                throw ApiException.Conflict("Không thể xóa trạng thái đang có công việc. Hãy chuyển công việc sang trạng thái khác trước.");
            s.DeletedAt = DateTimeOffset.UtcNow;
            await db.SaveChangesAsync(ct);
            return TypedResults.NoContent();
        });

        // ---------- labels ----------
        g.MapGet("/{pid:guid}/labels", async (string slug, Guid pid, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var (_, p, _, _) = await ProjectAccess.RequireReadAsync(db, slug, pid, me.RequiredUserId, ct);
            var rows = await db.Set<Label>().Where(l => l.ProjectId == p.Id).OrderBy(l => l.Name).ToListAsync(ct);
            return TypedResults.Ok(rows.Select(l => new LabelDto(l.Id, l.Name, l.Color)));
        });

        g.MapPost("/{pid:guid}/labels", async (string slug, Guid pid, LabelRequest r, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var (_, p, _, _) = await ProjectAccess.RequireWriteAsync(db, slug, pid, me.RequiredUserId, ct);
            new Validation().Required(r.Name, "name", "Tên nhãn", 60, 1).ThrowIfInvalid();
            var l = new Label { ProjectId = p.Id, Name = r.Name.Trim(), Color = string.IsNullOrWhiteSpace(r.Color) ? "#ab1f24" : r.Color };
            db.Add(l);
            await db.SaveChangesAsync(ct);
            return TypedResults.Created("", new LabelDto(l.Id, l.Name, l.Color));
        });

        g.MapPatch("/{pid:guid}/labels/{lid:guid}", async (string slug, Guid pid, Guid lid, LabelRequest r, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var (_, p, _, _) = await ProjectAccess.RequireWriteAsync(db, slug, pid, me.RequiredUserId, ct);
            var l = await db.Set<Label>().FirstOrDefaultAsync(x => x.Id == lid && x.ProjectId == p.Id, ct) ?? throw ApiException.NotFound();
            l.Name = r.Name.Trim(); if (!string.IsNullOrWhiteSpace(r.Color)) l.Color = r.Color;
            await db.SaveChangesAsync(ct);
            return TypedResults.NoContent();
        });

        g.MapDelete("/{pid:guid}/labels/{lid:guid}", async (string slug, Guid pid, Guid lid, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var (_, p, _, _) = await ProjectAccess.RequireWriteAsync(db, slug, pid, me.RequiredUserId, ct);
            var l = await db.Set<Label>().FirstOrDefaultAsync(x => x.Id == lid && x.ProjectId == p.Id, ct) ?? throw ApiException.NotFound();
            l.DeletedAt = DateTimeOffset.UtcNow;
            await db.SaveChangesAsync(ct);
            return TypedResults.NoContent();
        });

        // ---------- kinds ----------
        g.MapGet("/{pid:guid}/kinds", async (string slug, Guid pid, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var (_, p, _, _) = await ProjectAccess.RequireReadAsync(db, slug, pid, me.RequiredUserId, ct);
            var rows = await db.Set<ItemKind>().Where(k => k.ProjectId == p.Id).OrderBy(k => k.Name).ToListAsync(ct);
            return TypedResults.Ok(rows.Select(k => new KindDto(k.Id, k.Name, k.Icon, k.Color, k.IsDefault)));
        });

        g.MapPost("/{pid:guid}/kinds", async (string slug, Guid pid, KindRequest r, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var (_, p) = await ProjectAccess.RequireAdminAsync(db, slug, pid, me.RequiredUserId, ct);
            new Validation().Required(r.Name, "name", "Tên loại công việc", 60, 1).ThrowIfInvalid();
            var k = new ItemKind { ProjectId = p.Id, Name = r.Name.Trim(), Icon = r.Icon ?? "task", Color = r.Color ?? "#46505c" };
            db.Add(k);
            await db.SaveChangesAsync(ct);
            return TypedResults.Created("", new KindDto(k.Id, k.Name, k.Icon, k.Color, k.IsDefault));
        });

        g.MapPatch("/{pid:guid}/kinds/{kid:guid}", async (string slug, Guid pid, Guid kid, KindUpdateRequest r, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var (_, p) = await ProjectAccess.RequireAdminAsync(db, slug, pid, me.RequiredUserId, ct);
            var k = await db.Set<ItemKind>().FirstOrDefaultAsync(x => x.Id == kid && x.ProjectId == p.Id, ct) ?? throw ApiException.NotFound();
            if (r.Name is not null) { new Validation().Required(r.Name, "name", "Tên loại công việc", 60, 1).ThrowIfInvalid(); k.Name = r.Name.Trim(); }
            if (r.Icon is not null) k.Icon = r.Icon;
            if (r.Color is not null) k.Color = r.Color;
            if (r.IsDefault == true)
            {
                foreach (var other in await db.Set<ItemKind>().Where(x => x.ProjectId == p.Id && x.Id != kid).ToListAsync(ct)) other.IsDefault = false;
                k.IsDefault = true;
            }
            await db.SaveChangesAsync(ct);
            return TypedResults.Ok(new KindDto(k.Id, k.Name, k.Icon, k.Color, k.IsDefault));
        });

        g.MapDelete("/{pid:guid}/kinds/{kid:guid}", async (string slug, Guid pid, Guid kid, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var (_, p) = await ProjectAccess.RequireAdminAsync(db, slug, pid, me.RequiredUserId, ct);
            var k = await db.Set<ItemKind>().FirstOrDefaultAsync(x => x.Id == kid && x.ProjectId == p.Id, ct) ?? throw ApiException.NotFound();
            if (await db.Set<WorkItem>().AnyAsync(i => i.ProjectId == p.Id && i.KindId == kid, ct))
                throw ApiException.BadRequest("Không thể xóa loại công việc đang được sử dụng.");
            k.DeletedAt = DateTimeOffset.UtcNow;
            await db.SaveChangesAsync(ct);
            return TypedResults.NoContent();
        });

        // ---------- sprints ----------
        g.MapGet("/{pid:guid}/sprints", async (string slug, Guid pid, bool? includeArchived, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var (_, p, _, _) = await ProjectAccess.RequireReadAsync(db, slug, pid, me.RequiredUserId, ct);
            var q = db.Set<Sprint>().Where(s => s.ProjectId == p.Id);
            if (includeArchived != true) q = q.Where(s => s.ArchivedAt == null);
            var rows = await q.OrderByDescending(s => s.StartDate == null).ThenBy(s => s.StartDate).ThenBy(s => s.Position).ToListAsync(ct);
            var result = new List<SprintDto>();
            foreach (var s in rows) result.Add(await ToSprintDto(s, db, ct));
            return TypedResults.Ok(result);
        });

        g.MapPost("/{pid:guid}/sprints", async (string slug, Guid pid, SprintRequest r, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var (_, p, _, _) = await ProjectAccess.RequireWriteAsync(db, slug, pid, me.RequiredUserId, ct);
            var v = new Validation().Required(r.Name, "name", "Tên sprint", 120, 2);
            if (r.StartDate is not null && r.EndDate is not null && r.EndDate < r.StartDate) v.Add("endDate", "Ngày kết thúc phải sau ngày bắt đầu.");
            v.ThrowIfInvalid();
            var max = await db.Set<Sprint>().Where(s => s.ProjectId == p.Id).MaxAsync(s => (int?)s.Position, ct) ?? 0;
            var s = new Sprint { ProjectId = p.Id, WorkspaceId = p.WorkspaceId, Name = r.Name.Trim(), Description = r.Description?.Trim() ?? "", StartDate = r.StartDate, EndDate = r.EndDate, Position = max + 1000 };
            db.Add(s);
            await db.SaveChangesAsync(ct);
            return TypedResults.Created("", await ToSprintDto(s, db, ct));
        });

        g.MapPatch("/{pid:guid}/sprints/{sid:guid}", async (string slug, Guid pid, Guid sid, SprintRequest r, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var (_, p, _, _) = await ProjectAccess.RequireWriteAsync(db, slug, pid, me.RequiredUserId, ct);
            var s = await db.Set<Sprint>().FirstOrDefaultAsync(x => x.Id == sid && x.ProjectId == p.Id, ct) ?? throw ApiException.NotFound();
            if (r.Name is not null) s.Name = r.Name.Trim();
            if (r.Description is not null) s.Description = r.Description;
            if (r.StartDate is not null) s.StartDate = r.StartDate;
            if (r.EndDate is not null) s.EndDate = r.EndDate;
            await db.SaveChangesAsync(ct);
            return TypedResults.Ok(await ToSprintDto(s, db, ct));
        });

        g.MapDelete("/{pid:guid}/sprints/{sid:guid}", async (string slug, Guid pid, Guid sid, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var (_, p, _, _) = await ProjectAccess.RequireWriteAsync(db, slug, pid, me.RequiredUserId, ct);
            var s = await db.Set<Sprint>().FirstOrDefaultAsync(x => x.Id == sid && x.ProjectId == p.Id, ct) ?? throw ApiException.NotFound();
            var items = await db.Set<WorkItem>().Where(i => i.SprintId == sid).ToListAsync(ct);
            foreach (var i in items) i.SprintId = null;
            s.DeletedAt = DateTimeOffset.UtcNow;
            await db.SaveChangesAsync(ct);
            return TypedResults.NoContent();
        });

        g.MapPost("/{pid:guid}/sprints/{sid:guid}/archive", async (string slug, Guid pid, Guid sid, bool? restore, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var (_, p, _, _) = await ProjectAccess.RequireWriteAsync(db, slug, pid, me.RequiredUserId, ct);
            var s = await db.Set<Sprint>().FirstOrDefaultAsync(x => x.Id == sid && x.ProjectId == p.Id, ct) ?? throw ApiException.NotFound();
            s.ArchivedAt = restore == true ? null : DateTimeOffset.UtcNow;
            await db.SaveChangesAsync(ct);
            return TypedResults.NoContent();
        });

        g.MapPost("/{pid:guid}/sprints/{sid:guid}/items", async (string slug, Guid pid, Guid sid, SprintItemsRequest r, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var (_, p, _, _) = await ProjectAccess.RequireWriteAsync(db, slug, pid, me.RequiredUserId, ct);
            if (!await db.Set<Sprint>().AnyAsync(x => x.Id == sid && x.ProjectId == p.Id, ct)) throw ApiException.NotFound();
            var uid = me.RequiredUserId;
            var add = await db.Set<WorkItem>().Where(i => i.ProjectId == p.Id && r.Add.Contains(i.Id)).ToListAsync(ct);
            foreach (var i in add) { i.SprintId = sid; ActivityLog.Add(db, i.Id, uid, "updated", "sprint", null, sid.ToString()); }
            var rem = await db.Set<WorkItem>().Where(i => i.SprintId == sid && r.Remove.Contains(i.Id)).ToListAsync(ct);
            foreach (var i in rem) { i.SprintId = null; ActivityLog.Add(db, i.Id, uid, "updated", "sprint", sid.ToString(), null); }
            await db.SaveChangesAsync(ct);
            return TypedResults.NoContent();
        });

        g.MapPost("/{pid:guid}/sprints/{sid:guid}/transfer", async (string slug, Guid pid, Guid sid, SprintTransferRequest r, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var (_, p, _, _) = await ProjectAccess.RequireWriteAsync(db, slug, pid, me.RequiredUserId, ct);
            if (!await db.Set<Sprint>().AnyAsync(x => x.Id == sid && x.ProjectId == p.Id, ct)) throw ApiException.NotFound();
            if (!await db.Set<Sprint>().AnyAsync(x => x.Id == r.TargetSprintId && x.ProjectId == p.Id, ct)) throw ApiException.BadRequest("Sprint đích không tồn tại.");
            var doneGroups = new[] { StateGroup.Completed, StateGroup.Cancelled };
            var q = db.Set<WorkItem>().Where(i => i.SprintId == sid);
            if (r.MoveIncompleteOnly)
            {
                var doneStateIds = await db.Set<WorkflowState>().Where(s => s.ProjectId == p.Id && doneGroups.Contains(s.Group)).Select(s => s.Id).ToListAsync(ct);
                q = q.Where(i => !doneStateIds.Contains(i.StateId));
            }
            var items = await q.ToListAsync(ct);
            foreach (var i in items) { i.SprintId = r.TargetSprintId; ActivityLog.Add(db, i.Id, me.RequiredUserId, "updated", "sprint", sid.ToString(), r.TargetSprintId.ToString()); }
            await db.SaveChangesAsync(ct);
            return TypedResults.Ok(new SprintTransferResponse(items.Count));
        });

        // burndown: scope = item hiện trong sprint, remaining tính theo CompletedAt thật
        g.MapGet("/{pid:guid}/sprints/{sid:guid}/burndown", async (string slug, Guid pid, Guid sid, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var (_, p, _, _) = await ProjectAccess.RequireReadAsync(db, slug, pid, me.RequiredUserId, ct);
            var s = await db.Set<Sprint>().FirstOrDefaultAsync(x => x.Id == sid && x.ProjectId == p.Id, ct) ?? throw ApiException.NotFound();
            if (s.StartDate is null || s.EndDate is null || s.EndDate < s.StartDate)
                throw ApiException.BadRequest("Sprint cần có ngày bắt đầu và kết thúc để xem burndown.");
            var items = await db.Set<WorkItem>().Where(i => i.SprintId == sid && i.ArchivedAt == null && !i.IsDraft)
                .Select(i => new { i.CompletedAt, i.EstimatePoints }).ToListAsync(ct);
            var total = items.Count;
            var totalPoints = items.Sum(i => i.EstimatePoints ?? 0);
            var start = s.StartDate.Value; var end = s.EndDate.Value;
            var today = DateOnly.FromDateTime(DateTime.UtcNow);
            var days = new List<BurndownDayResponse>();
            var span = end.DayNumber - start.DayNumber;
            for (var d = 0; d <= span; d++)
            {
                var date = start.AddDays(d);
                var dayEnd = new DateTimeOffset(date.ToDateTime(TimeOnly.MaxValue), TimeSpan.Zero);
                var doneByDay = items.Count(i => i.CompletedAt != null && i.CompletedAt <= dayEnd);
                var pointsDone = items.Where(i => i.CompletedAt != null && i.CompletedAt <= dayEnd).Sum(i => i.EstimatePoints ?? 0);
                days.Add(new BurndownDayResponse(
                    date,
                    span == 0 ? 0 : Math.Round(total * (1 - d * 1.0 / span), 2),
                    span == 0 ? 0 : Math.Round(totalPoints * (1 - d * 1.0 / span), 2),
                    date > today ? (int?)null : total - doneByDay,
                    date > today ? (int?)null : totalPoints - pointsDone));
            }
            return TypedResults.Ok(new BurndownResponse(total, totalPoints, items.Count(i => i.CompletedAt != null), start, end, days));
        });

        // ---------- modules ----------
        g.MapGet("/{pid:guid}/modules", async (string slug, Guid pid, bool? includeArchived, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var (_, p, _, _) = await ProjectAccess.RequireReadAsync(db, slug, pid, me.RequiredUserId, ct);
            var q = db.Set<Module>().Where(m => m.ProjectId == p.Id);
            if (includeArchived != true) q = q.Where(m => m.ArchivedAt == null);
            var rows = await q.OrderBy(m => m.Name).ToListAsync(ct);
            var result = new List<ModuleDto>();
            foreach (var m in rows) result.Add(await ToModuleDto(m, db, ct));
            return TypedResults.Ok(result);
        });

        g.MapPost("/{pid:guid}/modules", async (string slug, Guid pid, ModuleRequest r, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var (_, p, _, _) = await ProjectAccess.RequireWriteAsync(db, slug, pid, me.RequiredUserId, ct);
            new Validation().Required(r.Name, "name", "Tên module", 120, 2).ThrowIfInvalid();
            var m = new Module
            {
                ProjectId = p.Id, WorkspaceId = p.WorkspaceId, Name = r.Name!.Trim(), Description = r.Description?.Trim() ?? "",
                Status = Enum.TryParse<ModuleStatus>(r.Status, true, out var st) ? st : ModuleStatus.Backlog,
                StartDate = r.StartDate, TargetDate = r.TargetDate, LeadId = r.LeadId,
            };
            db.Add(m);
            await db.SaveChangesAsync(ct);
            return TypedResults.Created("", await ToModuleDto(m, db, ct));
        });

        g.MapPatch("/{pid:guid}/modules/{mid:guid}", async (string slug, Guid pid, Guid mid, ModuleRequest r, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var (_, p, _, _) = await ProjectAccess.RequireWriteAsync(db, slug, pid, me.RequiredUserId, ct);
            var m = await db.Set<Module>().FirstOrDefaultAsync(x => x.Id == mid && x.ProjectId == p.Id, ct) ?? throw ApiException.NotFound();
            if (r.Name is not null) m.Name = r.Name.Trim();
            if (r.Description is not null) m.Description = r.Description;
            if (r.Status is not null && Enum.TryParse<ModuleStatus>(r.Status, true, out var st)) m.Status = st;
            if (r.StartDate is not null) m.StartDate = r.StartDate;
            if (r.TargetDate is not null) m.TargetDate = r.TargetDate;
            if (r.LeadId is not null) m.LeadId = r.LeadId == Guid.Empty ? null : r.LeadId;
            await db.SaveChangesAsync(ct);
            return TypedResults.Ok(await ToModuleDto(m, db, ct));
        });

        g.MapDelete("/{pid:guid}/modules/{mid:guid}", async (string slug, Guid pid, Guid mid, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var (_, p, _, _) = await ProjectAccess.RequireWriteAsync(db, slug, pid, me.RequiredUserId, ct);
            var m = await db.Set<Module>().FirstOrDefaultAsync(x => x.Id == mid && x.ProjectId == p.Id, ct) ?? throw ApiException.NotFound();
            var links = await db.Set<WorkItemModule>().Where(x => x.ModuleId == mid).ToListAsync(ct);
            db.RemoveRange(links);
            m.DeletedAt = DateTimeOffset.UtcNow;
            await db.SaveChangesAsync(ct);
            return TypedResults.NoContent();
        });

        g.MapPost("/{pid:guid}/modules/{mid:guid}/archive", async (string slug, Guid pid, Guid mid, bool? restore, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var (_, p, _, _) = await ProjectAccess.RequireWriteAsync(db, slug, pid, me.RequiredUserId, ct);
            var m = await db.Set<Module>().FirstOrDefaultAsync(x => x.Id == mid && x.ProjectId == p.Id, ct) ?? throw ApiException.NotFound();
            m.ArchivedAt = restore == true ? null : DateTimeOffset.UtcNow;
            await db.SaveChangesAsync(ct);
            return TypedResults.NoContent();
        });

        g.MapGet("/{pid:guid}/modules/{mid:guid}/items", async (string slug, Guid pid, Guid mid, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var (_, p, _, _) = await ProjectAccess.RequireReadAsync(db, slug, pid, me.RequiredUserId, ct);
            if (!await db.Set<Module>().AnyAsync(x => x.Id == mid && x.ProjectId == p.Id, ct)) throw ApiException.NotFound();
            var itemIds = await db.Set<WorkItemModule>().Where(x => x.ModuleId == mid).Select(x => x.ItemId).ToListAsync(ct);
            var rows = await db.Set<WorkItem>().Where(i => itemIds.Contains(i.Id) && i.ArchivedAt == null)
                .OrderBy(i => i.SortOrder).Select(i => new { i.Id, i.Sequence, i.Title, i.StateId, i.Priority, i.DueDate }).ToListAsync(ct);
            var stateIds = rows.Select(i => i.StateId).Distinct().ToList();
            var states = await db.Set<WorkflowState>().Where(s => stateIds.Contains(s.Id)).ToDictionaryAsync(s => s.Id, ct);
            return TypedResults.Ok(rows.Select(i =>
            {
                states.TryGetValue(i.StateId, out var st);
                return new ModuleItemDto(i.Id, p.Key + "-" + i.Sequence, i.Title, i.StateId, st?.Name ?? "?", st?.Color ?? "#8a8f98", st?.Group.ToString() ?? "Unstarted", i.Priority.ToString(), i.DueDate);
            }));
        });

        g.MapPost("/{pid:guid}/modules/{mid:guid}/items", async (string slug, Guid pid, Guid mid, ModuleItemsRequest r, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var (_, p, _, _) = await ProjectAccess.RequireWriteAsync(db, slug, pid, me.RequiredUserId, ct);
            if (!await db.Set<Module>().AnyAsync(x => x.Id == mid && x.ProjectId == p.Id, ct)) throw ApiException.NotFound();
            var itemIds = await db.Set<WorkItem>().Where(i => i.ProjectId == p.Id && (r.Add.Contains(i.Id) || r.Remove.Contains(i.Id))).Select(i => i.Id).ToListAsync(ct);
            foreach (var id in r.Add.Where(itemIds.Contains))
                if (!await db.Set<WorkItemModule>().AnyAsync(x => x.ModuleId == mid && x.ItemId == id, ct))
                    db.Add(new WorkItemModule { ModuleId = mid, ItemId = id });
            var toRemove = await db.Set<WorkItemModule>().Where(x => x.ModuleId == mid && r.Remove.Contains(x.ItemId)).ToListAsync(ct);
            db.RemoveRange(toRemove);
            await db.SaveChangesAsync(ct);
            return TypedResults.NoContent();
        });

        g.MapPost("/{pid:guid}/modules/{mid:guid}/links", async (string slug, Guid pid, Guid mid, ModuleLinkRequest r, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var (_, p, _, _) = await ProjectAccess.RequireWriteAsync(db, slug, pid, me.RequiredUserId, ct);
            if (!await db.Set<Module>().AnyAsync(x => x.Id == mid && x.ProjectId == p.Id, ct)) throw ApiException.NotFound();
            var v = new Validation().Required(r.Title, "title", "Tiêu đề", 120, 1).Url(r.Url);
            v.ThrowIfInvalid();
            var l = new ModuleLink { ModuleId = mid, Title = r.Title.Trim(), Url = r.Url.Trim() };
            db.Add(l);
            await db.SaveChangesAsync(ct);
            return TypedResults.Created("", new ModuleLinkDto(l.Id, l.Title, l.Url));
        });

        g.MapDelete("/{pid:guid}/modules/{mid:guid}/links/{lid:guid}", async (string slug, Guid pid, Guid mid, Guid lid, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var (_, p, _, _) = await ProjectAccess.RequireWriteAsync(db, slug, pid, me.RequiredUserId, ct);
            var l = await db.Set<ModuleLink>().FirstOrDefaultAsync(x => x.Id == lid && x.ModuleId == mid, ct) ?? throw ApiException.NotFound();
            l.DeletedAt = DateTimeOffset.UtcNow;
            await db.SaveChangesAsync(ct);
            return TypedResults.NoContent();
        });

        // ---------- toàn bộ relations của project (phục vụ timeline dependencies) ----------
        g.MapGet("/{pid:guid}/relations", async (string slug, Guid pid, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var (_, p, _, _) = await ProjectAccess.RequireReadAsync(db, slug, pid, me.RequiredUserId, ct);
            var itemIds = await db.Set<WorkItem>().Where(i => i.ProjectId == p.Id).Select(i => i.Id).ToListAsync(ct);
            var rows = await db.Set<ItemRelation>().Where(r => itemIds.Contains(r.ItemId) && itemIds.Contains(r.OtherItemId)).ToListAsync(ct);
            return TypedResults.Ok(rows.Select(r => new ProjectRelationResponse(r.Id, r.ItemId, r.OtherItemId, r.Type.ToString())));
        });

        // ---------- saved views ----------
        g.MapGet("/{pid:guid}/views", async (string slug, Guid pid, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var uid = me.RequiredUserId;
            var (_, p, _, _) = await ProjectAccess.RequireReadAsync(db, slug, pid, uid, ct);
            var rows = await db.Set<SavedView>().Where(x => x.ProjectId == p.Id && (x.IsShared || x.OwnerId == uid)).OrderBy(x => x.Position).ToListAsync(ct);
            return TypedResults.Ok(rows.Select(ToViewDto));
        });

        g.MapPost("/{pid:guid}/views", async (string slug, Guid pid, ViewRequest r, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var (_, p, _, _) = await ProjectAccess.RequireWriteAsync(db, slug, pid, me.RequiredUserId, ct);
            new Validation().Required(r.Name, "name", "Tên view", 80, 1).ThrowIfInvalid();
            var max = await db.Set<SavedView>().Where(x => x.ProjectId == p.Id).MaxAsync(x => (double?)x.Position, ct) ?? 0;
            var vw = new SavedView { WorkspaceId = p.WorkspaceId, ProjectId = p.Id, Name = r.Name.Trim(), FiltersJson = r.FiltersJson, DisplayJson = r.DisplayJson, IsShared = r.IsShared, OwnerId = me.RequiredUserId, Position = max + 1000 };
            db.Add(vw);
            await db.SaveChangesAsync(ct);
            return TypedResults.Created("", ToViewDto(vw));
        });

        g.MapPatch("/{pid:guid}/views/{vid:guid}", async (string slug, Guid pid, Guid vid, ViewRequest r, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var uid = me.RequiredUserId;
            var (_, p, _, _) = await ProjectAccess.RequireWriteAsync(db, slug, pid, uid, ct);
            var vw = await db.Set<SavedView>().FirstOrDefaultAsync(x => x.Id == vid && x.ProjectId == p.Id, ct) ?? throw ApiException.NotFound();
            if (vw.OwnerId != uid) throw ApiException.Forbidden("Chỉ chủ view mới được sửa.");
            vw.Name = r.Name.Trim(); vw.FiltersJson = r.FiltersJson; vw.DisplayJson = r.DisplayJson; vw.IsShared = r.IsShared;
            await db.SaveChangesAsync(ct);
            return TypedResults.NoContent();
        });

        g.MapDelete("/{pid:guid}/views/{vid:guid}", async (string slug, Guid pid, Guid vid, ICurrentUser me, TwDbContext db, CancellationToken ct) =>
        {
            var uid = me.RequiredUserId;
            var (_, p, _, _) = await ProjectAccess.RequireWriteAsync(db, slug, pid, uid, ct);
            var vw = await db.Set<SavedView>().FirstOrDefaultAsync(x => x.Id == vid && x.ProjectId == p.Id, ct) ?? throw ApiException.NotFound();
            if (vw.OwnerId != uid) throw ApiException.Forbidden("Chỉ chủ view mới được xóa.");
            vw.DeletedAt = DateTimeOffset.UtcNow;
            await db.SaveChangesAsync(ct);
            return TypedResults.NoContent();
        });
    }

    private static async Task<ProjectDto> ToDto(Project p, Guid uid, TwDbContext db, CancellationToken ct)
    {
        var member = await db.Set<ProjectMember>().FirstOrDefaultAsync(m => m.ProjectId == p.Id && m.UserId == uid, ct);
        var memberCount = await db.Set<ProjectMember>().CountAsync(m => m.ProjectId == p.Id, ct);
        var itemCount = await db.Set<WorkItem>().CountAsync(i => i.ProjectId == p.Id && i.ArchivedAt == null, ct);
        var leadName = p.LeadId is null ? null : (await db.Set<Modules.Identity.User>().FirstOrDefaultAsync(u => u.Id == p.LeadId, ct))?.DisplayName;
        return new ProjectDto(p.Id, p.Name, p.Key, p.Description, p.CoverUrl, p.Icon, p.Color, p.Network == ProjectNetwork.Private,
            p.LeadId, leadName, p.ArchivedAt, p.CyclesEnabled, p.ModulesEnabled, p.PagesEnabled, p.ViewsEnabled, p.IntakeEnabled,
            p.RequireApprovalToComplete, p.EstimateScale.ToString(), p.Kind.ToString(), memberCount, itemCount, member?.Role.ToString() ?? "None", false, p.CreatedAt);
    }

    private static async Task<SprintDto> ToSprintDto(Sprint s, TwDbContext db, CancellationToken ct)
    {
        var items = await db.Set<WorkItem>().Where(i => i.SprintId == s.Id && i.ArchivedAt == null).ToListAsync(ct);
        var doneGroups = new[] { StateGroup.Completed, StateGroup.Cancelled };
        var doneStateIds = items.Count == 0 ? [] : await db.Set<WorkflowState>().Where(x => doneGroups.Contains(x.Group)).Select(x => x.Id).ToListAsync(ct);
        return new SprintDto(s.Id, s.Name, s.Description, s.StartDate, s.EndDate, s.Position, s.ArchivedAt is not null,
            items.Count, items.Count(i => doneStateIds.Contains(i.StateId)), s.CreatedAt);
    }

    private static async Task<ModuleDto> ToModuleDto(Module m, TwDbContext db, CancellationToken ct)
    {
        var itemIds = await db.Set<WorkItemModule>().Where(x => x.ModuleId == m.Id).Select(x => x.ItemId).ToListAsync(ct);
        var items = await db.Set<WorkItem>().Where(i => itemIds.Contains(i.Id) && i.ArchivedAt == null).Select(i => i.StateId).ToListAsync(ct);
        var doneGroups = new[] { StateGroup.Completed, StateGroup.Cancelled };
        var doneStateIds = await db.Set<WorkflowState>().Where(x => doneGroups.Contains(x.Group)).Select(x => x.Id).ToListAsync(ct);
        var links = await db.Set<ModuleLink>().Where(l => l.ModuleId == m.Id).Select(l => new ModuleLinkDto(l.Id, l.Title, l.Url)).ToListAsync(ct);
        var leadName = m.LeadId is null ? null : (await db.Set<Modules.Identity.User>().FirstOrDefaultAsync(u => u.Id == m.LeadId, ct))?.DisplayName;
        return new ModuleDto(m.Id, m.Name, m.Description, m.Status.ToString(), m.StartDate, m.TargetDate, m.LeadId, leadName,
            m.ArchivedAt is not null, items.Count, items.Count(doneStateIds.Contains), links, m.CreatedAt);
    }

    private static ViewDto ToViewDto(SavedView v) => new(v.Id, v.ProjectId, v.Name, v.FiltersJson, v.DisplayJson, v.IsShared, v.Position);
}
