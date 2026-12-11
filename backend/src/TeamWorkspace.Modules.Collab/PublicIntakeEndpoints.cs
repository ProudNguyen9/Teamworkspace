using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.EntityFrameworkCore;
using TeamWorkspace.Modules.Work;
using TeamWorkspace.Modules.Workspaces;
using TeamWorkspace.SharedKernel;

namespace TeamWorkspace.Modules.Collab;

public sealed record PublicIntakeFormDto(string ProjectName, string ProjectColor, string WorkspaceName, bool RequireEmail, bool AllowPriority);
public sealed record PublicIntakeRequest(string Title, string? DescriptionText = null, string? Email = null, string? Priority = null);

public sealed partial class CollabModule
{
    /// <summary>Biểu mẫu intake công khai — người ngoài workspace gửi yêu cầu không cần tài khoản.</summary>
    public void MapPublicIntakeEndpoints(IEndpointRouteBuilder root)
    {
        var pub = root.MapGroup("/api/public/intake").WithTags("Public Intake").AllowAnonymous();

        pub.MapGet("/{token}", async (string token, TwDbContext db, CancellationToken ct) =>
        {
            var s = await db.Set<IntakeShare>().FirstOrDefaultAsync(x => x.Token == token && x.Enabled, ct) ?? throw ApiException.NotFound("Biểu mẫu không tồn tại hoặc đã đóng.");
            var p = await db.Set<Project>().FirstAsync(x => x.Id == s.ProjectId, ct);
            var w = await db.Set<Workspace>().FirstAsync(x => x.Id == p.WorkspaceId, ct);
            return TypedResults.Ok(new PublicIntakeFormDto(p.Name, p.Color, w.Name, s.RequireEmail, s.AllowPriority));
        });

        pub.MapPost("/{token}", async (string token, PublicIntakeRequest r, TwDbContext db, IEventBus bus, CancellationToken ct) =>
        {
            var s = await db.Set<IntakeShare>().FirstOrDefaultAsync(x => x.Token == token && x.Enabled, ct) ?? throw ApiException.NotFound("Biểu mẫu không tồn tại hoặc đã đóng.");
            var p = await db.Set<Project>().FirstOrDefaultAsync(x => x.Id == s.ProjectId && x.DeletedAt == null) ?? throw ApiException.NotFound();
            var v = new Validation().Required(r.Title, "title", "Tiêu đề yêu cầu", 255, 3).MaxLength(r.DescriptionText, "descriptionText", "Mô tả", 20000);
            if (s.RequireEmail) v.Email(r.Email); else if (!string.IsNullOrWhiteSpace(r.Email)) v.Email(r.Email);
            v.ThrowIfInvalid();
            var esc = (string? t) => t is null ? "" : System.Net.WebUtility.HtmlEncode(t).Replace("\n", "<br/>");
            var max = await db.Set<IntakeItem>().Where(i => i.ProjectId == p.Id).MaxAsync(i => (int?)i.Sequence, ct) ?? 0;
            var item = new IntakeItem
            {
                ProjectId = p.Id, WorkspaceId = p.WorkspaceId, Sequence = max + 1,
                Title = r.Title.Trim(), DescriptionHtml = $"<p>{esc(r.DescriptionText)}</p>",
                DescriptionText = r.DescriptionText?.Trim() ?? "", CreatedByEmail = r.Email?.Trim(),
                Priority = s.AllowPriority && Enum.TryParse<Priority>(r.Priority, true, out var pri) ? pri.ToString() : "None",
            };
            db.Add(item);
            await db.SaveChangesAsync(ct);
            var ws = await db.Set<Workspace>().FirstAsync(x => x.Id == p.WorkspaceId, ct);
            var leads = await db.Set<ProjectMember>().Where(m => m.ProjectId == p.Id && m.Role == ProjectRole.Lead).Select(m => m.UserId).ToListAsync(ct);
            if (p.LeadId is not null && !leads.Contains(p.LeadId.Value)) leads.Add(p.LeadId.Value);
            await bus.PublishAsync(new IntakeSubmittedEvent(p.WorkspaceId, ws.Slug, p.Id, p.Key, item.Id, item.Title, Guid.Empty, leads), ct);
            return TypedResults.Ok(new { submitted = true, sequence = item.Sequence });
        });
    }
}
