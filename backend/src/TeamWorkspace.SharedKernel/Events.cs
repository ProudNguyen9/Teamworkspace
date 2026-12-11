namespace TeamWorkspace.SharedKernel;

/// <summary>Sự kiện công việc: tạo/sửa/xóa/lưu trữ. Module Collab tạo thông báo, module Platform gửi webhook.</summary>
public sealed record WorkItemEvent(
    Guid WorkspaceId, string WorkspaceSlug, Guid ProjectId, string ProjectKey,
    Guid WorkItemId, string ItemKey, string Title, string Action, Guid ActorId,
    IReadOnlyList<Guid> AssigneeIds, IReadOnlyList<Guid> PreviousAssigneeIds,
    IReadOnlyList<string> ChangedFields, IReadOnlyList<Guid> SubscriberIds, string? NewState = null) : IDomainEvent;

public sealed record CommentEvent(
    Guid WorkspaceId, string WorkspaceSlug, Guid ProjectId, string ProjectKey,
    Guid WorkItemId, string ItemKey, string Title, Guid CommentId, Guid ActorId,
    string Preview, IReadOnlyList<Guid> MentionedUserIds, IReadOnlyList<Guid> SubscriberIds) : IDomainEvent;

public sealed record WorkspaceInviteEvent(
    Guid WorkspaceId, string WorkspaceName, string WorkspaceSlug, string Email,
    Guid? InviteeUserId, Guid InvitedBy, Guid InviteId, string Token) : IDomainEvent;

public sealed record IntakeSubmittedEvent(
    Guid WorkspaceId, string WorkspaceSlug, Guid ProjectId, string ProjectKey, Guid IntakeId, string Title,
    Guid ActorId, IReadOnlyList<Guid> ProjectLeadIds) : IDomainEvent;

/// <summary>Quy tắc tự động hóa vừa chạy trên một công việc — Collab chuyển thành thông báo cho người nhận.</summary>
public sealed record AutomationNoticeEvent(
    Guid WorkspaceId, string WorkspaceSlug, Guid ProjectId, Guid WorkItemId, string ItemTitle,
    string RuleName, string Detail, IReadOnlyList<Guid> RecipientIds) : IDomainEvent;
