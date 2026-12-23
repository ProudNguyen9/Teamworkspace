using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using TeamWorkspace.Modules.Workspaces;
using TeamWorkspace.SharedKernel;

namespace TeamWorkspace.Modules.Work;

public static class ProjectAccess
{
    /// <summary>Yêu cầu quyền đọc project: ws member + (project workspace-visible hoặc project member hoặc ws admin).</summary>
    public static async Task<(Workspace Ws, Project Project, WorkspaceMember WsMember, ProjectMember? ProjMember)> RequireReadAsync(
        TwDbContext db, string slug, Guid projectId, Guid uid, CancellationToken ct)
    {
        var (ws, wsm) = await WsAccess.RequireAsync(db, slug, uid, WsRole.Guest, ct);
        var p = await db.Set<Project>().FirstOrDefaultAsync(x => x.Id == projectId && x.WorkspaceId == ws.Id, ct) ?? throw ApiException.NotFound();
        var pm = await db.Set<ProjectMember>().FirstOrDefaultAsync(x => x.ProjectId == projectId && x.UserId == uid, ct);
        var wsAdmin = wsm.Role is WsRole.Owner or WsRole.Admin;
        if (p.Network == ProjectNetwork.Private && pm is null && !wsAdmin) throw ApiException.Forbidden();
        return (ws, p, wsm, pm);
    }

    /// <summary>Danh sách project user được phép đọc trong workspace — dùng cho search/analytics/home tổng hợp.</summary>
    public static async Task<HashSet<Guid>> ReadableProjectIdsAsync(TwDbContext db, Guid workspaceId, Guid uid, WsRole wsRole, CancellationToken ct)
    {
        if (wsRole is WsRole.Owner or WsRole.Admin)
            return (await db.Set<Project>().Where(p => p.WorkspaceId == workspaceId).Select(p => p.Id).ToListAsync(ct)).ToHashSet();
        var memberIds = db.Set<ProjectMember>().Where(m => m.UserId == uid).Select(m => m.ProjectId);
        return (await db.Set<Project>().Where(p => p.WorkspaceId == workspaceId && (p.Network == ProjectNetwork.Workspace || memberIds.Contains(p.Id)))
            .Select(p => p.Id).ToListAsync(ct)).ToHashSet();
    }

    /// <summary>Yêu cầu quyền sửa nội dung trong project (tạo/sửa item, comment…).</summary>
    public static async Task<(Workspace Ws, Project Project, WorkspaceMember WsMember, ProjectMember? ProjMember)> RequireWriteAsync(
        TwDbContext db, string slug, Guid projectId, Guid uid, CancellationToken ct)
    {
        var r = await RequireReadAsync(db, slug, projectId, uid, ct);
        var wsAdmin = r.WsMember.Role is WsRole.Owner or WsRole.Admin;
        if (r.ProjMember?.Role is ProjectRole.Viewer or null && !wsAdmin)
            throw ApiException.Forbidden("Bạn chỉ có quyền xem trong project này.");
        return r;
    }

    /// <summary>Yêu cầu quyền quản trị project (đổi cấu hình, states, members…).</summary>
    public static async Task<(Workspace Ws, Project Project)> RequireAdminAsync(
        TwDbContext db, string slug, Guid projectId, Guid uid, CancellationToken ct)
    {
        var r = await RequireReadAsync(db, slug, projectId, uid, ct);
        var wsAdmin = r.WsMember.Role is WsRole.Owner or WsRole.Admin;
        if (r.ProjMember?.Role != ProjectRole.Lead && !wsAdmin) throw ApiException.Forbidden("Cần quyền quản trị project.");
        return (r.Ws, r.Project);
    }
}

public static class ItemSeq
{
    public static async Task<int> NextAsync(TwDbContext db, Guid projectId, CancellationToken ct)
    {
        var max = await db.Set<WorkItem>().Where(i => i.ProjectId == projectId).MaxAsync(i => (int?)i.Sequence, ct) ?? 0;
        return max + 1;
    }
}

/// <summary>Cho phép join realtime của bảng Kanban khi user đọc được project (cùng luật với ProjectAccess.RequireReadAsync).</summary>
public sealed class BoardRealtimeAccess(TwDbContext db) : IBoardRealtimeAccess
{
    public async Task<bool> CanAccessProjectAsync(Guid userId, Guid projectId, CancellationToken ct)
    {
        var p = await db.Set<Project>().Where(x => x.Id == projectId && x.DeletedAt == null)
            .Select(x => new { x.WorkspaceId, x.Network }).FirstOrDefaultAsync(ct);
        if (p is null) return false;
        var wsm = await WsAccess.MembershipAsync(db, p.WorkspaceId, userId, ct);
        if (wsm is null) return false;
        if (wsm.Role is WsRole.Owner or WsRole.Admin) return true;
        if (p.Network != ProjectNetwork.Private) return true;
        return await db.Set<ProjectMember>().AnyAsync(x => x.ProjectId == projectId && x.UserId == userId, ct);
    }
}

public static class ActivityLog
{
    public static void Add(TwDbContext db, Guid itemId, Guid? actor, string action, string? field = null, string? oldV = null, string? newV = null)
        => db.Add(new ItemActivity { ItemId = itemId, ActorId = actor, Action = action, Field = field, OldValue = oldV, NewValue = newV });
}

public sealed partial class WorkModule : IModule
{
    public string Name => "Work";

    public void ConfigureServices(IServiceCollection services, IConfiguration config)
    {
        services.AddHostedService<RecurringWorker>();
        services.AddScoped<IBoardRealtimeAccess, BoardRealtimeAccess>();
    }

    public void ConfigureModel(ModelBuilder model)
    {
        model.Entity<Project>(e =>
        {
            e.HasIndex(p => new { p.WorkspaceId, p.Key }).IsUnique().HasFilter("[DeletedAt] IS NULL");
            e.HasIndex(p => p.WorkspaceId);
            e.HasIndex(p => p.SbProjectId).IsUnique().HasFilter("[SbProjectId] IS NOT NULL");
        });
        model.Entity<WorkflowState>(e => e.HasIndex(s => new { s.ProjectId, s.Position }));
        model.Entity<Label>(e => e.HasIndex(l => new { l.ProjectId, l.Name }).IsUnique().HasFilter("[DeletedAt] IS NULL"));
        model.Entity<Sprint>(e => e.HasIndex(s => s.ProjectId));
        model.Entity<Module>(e => e.HasIndex(m => m.ProjectId));
        model.Entity<WorkItem>(e =>
        {
            e.HasIndex(i => new { i.ProjectId, i.Sequence }).IsUnique().HasFilter("[DeletedAt] IS NULL");
            e.HasIndex(i => new { i.ProjectId, i.StateId });
            e.HasIndex(i => new { i.ProjectId, i.ParentId });
            e.HasIndex(i => new { i.ProjectId, i.SprintId });
            e.HasIndex(i => new { i.WorkspaceId, i.DueDate });
        });
        model.Entity<WorkItemAssignee>(e => e.HasIndex(a => new { a.ItemId, a.UserId }).IsUnique());
        model.Entity<WorkItemLabel>(e => e.HasIndex(l => new { l.ItemId, l.LabelId }).IsUnique());
        model.Entity<WorkItemModule>(e => e.HasIndex(m => new { m.ItemId, m.ModuleId }).IsUnique());
        model.Entity<Comment>(e => e.HasIndex(c => c.ItemId));
        model.Entity<Reaction>(e => e.HasIndex(r => new { r.TargetType, r.TargetId, r.UserId, r.Emoji }).IsUnique());
        model.Entity<ItemRelation>(e => e.HasIndex(r => new { r.ItemId, r.OtherItemId, r.Type }).IsUnique());
        model.Entity<ItemSubscriber>(e => e.HasIndex(s => new { s.ItemId, s.UserId }).IsUnique());
        model.Entity<ItemActivity>(e => e.HasIndex(a => a.ItemId));
        model.Entity<SavedView>(e => e.HasIndex(v => new { v.WorkspaceId, v.ProjectId }));
        model.Entity<WorkItem>(e => { e.HasIndex(i => i.MilestoneId); e.HasIndex(i => i.ReleaseId); });
        model.Entity<TransitionRule>(e => e.HasIndex(r => r.ProjectId));
        model.Entity<ItemApproval>(e => { e.HasIndex(a => a.ItemId); e.HasIndex(a => new { a.ItemId, a.ApproverId, a.Status }); });
        model.Entity<AutomationRule>(e => e.HasIndex(r => r.ProjectId));
        model.Entity<RecurringItem>(e => { e.HasIndex(r => r.ProjectId); e.HasIndex(r => new { r.Active, r.NextRunAt }); });
        model.Entity<CustomFieldDef>(e => e.HasIndex(f => new { f.ProjectId, f.KindId }));
        model.Entity<CustomFieldValue>(e => e.HasIndex(v => new { v.ItemId, v.FieldId }).IsUnique());
        model.Entity<WorkTemplate>(e => e.HasIndex(t => new { t.WorkspaceId, t.Scope }));
        model.Entity<Worklog>(e => e.HasIndex(w => w.ItemId));
        model.Entity<Milestone>(e => e.HasIndex(m => m.ProjectId));
        model.Entity<Release>(e => e.HasIndex(r => r.ProjectId));
        model.Entity<RepoConnection>(e => e.HasIndex(r => r.ProjectId));
        model.Entity<ItemExternalRef>(e => e.HasIndex(r => r.ItemId));
        model.Entity<IntakeShare>(e => { e.HasIndex(s => s.Token).IsUnique(); e.HasIndex(s => s.ProjectId); });
    }

    public void MapEndpoints(IEndpointRouteBuilder root)
    {
        MapProjectEndpoints(root);
        MapItemEndpoints(root);
        MapGovernanceEndpoints(root);
        MapAutomationEndpoints(root);
        MapFieldEndpoints(root);
        MapPlanningEndpoints(root);
        MapWorkspaceEndpoints(root);
        MapCrossProjectEndpoints(root);
        MapGitWebhookEndpoints(root);
    }
}
