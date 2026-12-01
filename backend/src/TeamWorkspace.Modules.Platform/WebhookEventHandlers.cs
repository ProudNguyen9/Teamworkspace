using TeamWorkspace.SharedKernel;

namespace TeamWorkspace.Modules.Platform;

/// <summary>Domain events → gửi webhook ra ngoài (fire-and-forget theo cấu hình từng hook).</summary>
public sealed class WebhookEventHandlers(WebhookDispatcher dispatcher) : IEventHandler<WorkItemEvent>, IEventHandler<CommentEvent>
{
    public async Task HandleAsync(WorkItemEvent e, CancellationToken ct) =>
        await dispatcher.DispatchAsync(e.WorkspaceId, e.Action switch
        {
            "created" => "item.created", "deleted" => "item.deleted", "archived" => "item.updated", _ => "item.updated",
        }, new { e.ItemKey, e.Title, e.Action, e.WorkItemId, e.ProjectId, changed = e.ChangedFields }, ct);

    public async Task HandleAsync(CommentEvent e, CancellationToken ct) =>
        await dispatcher.DispatchAsync(e.WorkspaceId, "comment.created", new { e.ItemKey, e.Title, e.CommentId, e.Preview }, ct);
}
