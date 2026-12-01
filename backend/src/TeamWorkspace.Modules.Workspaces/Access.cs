using Microsoft.EntityFrameworkCore;
using TeamWorkspace.SharedKernel;

namespace TeamWorkspace.Modules.Workspaces;

/// <summary>Helper phân quyền dùng chung cho mọi module: resolve workspace/project + kiểm tra vai trò.</summary>
public static class WsAccess
{
    public static async Task<Workspace> GetWorkspaceAsync(TwDbContext db, string slug, CancellationToken ct) =>
        await db.Set<Workspace>().FirstOrDefaultAsync(w => w.Slug == slug, ct)
        ?? throw ApiException.NotFound("Không tìm thấy workspace.");

    public static async Task<WorkspaceMember?> MembershipAsync(TwDbContext db, Guid workspaceId, Guid userId, CancellationToken ct) =>
        await db.Set<WorkspaceMember>().FirstOrDefaultAsync(m => m.WorkspaceId == workspaceId && m.UserId == userId, ct);

    /// <summary>Lấy workspace và đảm bảo user là thành viên có vai trò tối thiểu.</summary>
    public static async Task<(Workspace Ws, WorkspaceMember Member)> RequireAsync(TwDbContext db, string slug, Guid userId, WsRole min, CancellationToken ct)
    {
        var ws = await GetWorkspaceAsync(db, slug, ct);
        var member = await MembershipAsync(db, ws.Id, userId, ct)
            ?? throw ApiException.Forbidden("Bạn không phải thành viên của workspace này.");
        if (member.Role < min) throw ApiException.Forbidden();
        return (ws, member);
    }

    public static async Task<ProjectMember?> ProjectMembershipAsync(TwDbContext db, Guid projectId, Guid userId, CancellationToken ct) =>
        await db.Set<ProjectMember>().FirstOrDefaultAsync(m => m.ProjectId == projectId && m.UserId == userId, ct);

    /// <summary>Quyền hiệu lực trong project: lead/admin workspace luôn qua được; member project thường thì theo vai trò project.</summary>
    public static async Task RequireProjectAsync(TwDbContext db, Guid projectId, Guid workspaceId, Guid userId, ProjectRole min, CancellationToken ct)
    {
        var wsMember = await MembershipAsync(db, workspaceId, userId, ct)
            ?? throw ApiException.Forbidden("Bạn không phải thành viên của workspace này.");
        if (wsMember.Role >= WsRole.Admin) return; // admin workspace toàn quyền project trong workspace
        var pm = await ProjectMembershipAsync(db, projectId, userId, ct)
            ?? throw ApiException.Forbidden("Bạn chưa được thêm vào project này.");
        if (pm.Role < min) throw ApiException.Forbidden();
    }
}
