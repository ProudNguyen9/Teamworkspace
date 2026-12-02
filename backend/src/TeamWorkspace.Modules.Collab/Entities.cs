using TeamWorkspace.SharedKernel;

namespace TeamWorkspace.Modules.Collab;

public enum IntakeStatus { Pending, Accepted, Declined, Spam }

public sealed class Favorite : Entity
{
    public Guid UserId { get; set; }
    public Guid WorkspaceId { get; set; }
    public string TargetType { get; set; } = ""; // project | item | page | view | sprint | module
    public Guid TargetId { get; set; }
    public Guid? FolderId { get; set; }
}

public sealed class FavoriteFolder : Entity, ISoftDelete
{
    public Guid WorkspaceId { get; set; }
    public Guid UserId { get; set; }
    public string Name { get; set; } = "";
    public double Position { get; set; } = 65535;
    public DateTimeOffset? DeletedAt { get; set; }
}

public sealed class RecentVisit : Entity
{
    public Guid UserId { get; set; }
    public Guid WorkspaceId { get; set; }
    public string TargetType { get; set; } = "";
    public Guid TargetId { get; set; }
    public DateTimeOffset VisitedAt { get; set; }
}

public sealed class QuickLink : Entity, ISoftDelete
{
    public Guid WorkspaceId { get; set; }
    public string Title { get; set; } = "";
    public string Url { get; set; } = "";
    public double Position { get; set; } = 65535;
    public Guid? CreatedBy { get; set; }
    public DateTimeOffset? DeletedAt { get; set; }
}

public sealed class Sticky : Entity, ISoftDelete, IUpdatable
{
    public Guid WorkspaceId { get; set; }
    public Guid OwnerId { get; set; }
    public string Title { get; set; } = "";
    public string ContentHtml { get; set; } = "";
    public string Color { get; set; } = "#fff3cd";
    public double Position { get; set; } = 65535;
    public DateTimeOffset UpdatedAt { get; set; }
    public DateTimeOffset? DeletedAt { get; set; }
}

public sealed class Notification : Entity
{
    public Guid UserId { get; set; }
    public Guid? WorkspaceId { get; set; }
    public string Kind { get; set; } = ""; // assigned | comment | invite | mention | system
    public string Title { get; set; } = "";
    public string Body { get; set; } = "";
    public string Url { get; set; } = "";
    public Guid? ActorId { get; set; }
    public DateTimeOffset? ReadAt { get; set; }
    public DateTimeOffset? ArchivedAt { get; set; }
}

public sealed class NotificationPreference : Entity
{
    public Guid UserId { get; set; }
    public bool ItemAssigned { get; set; } = true;
    public bool CommentOnSubscribed { get; set; } = true;
    public bool Invites { get; set; } = true;
    public bool Mentions { get; set; } = true;
    public bool EmailNotifications { get; set; } = false;
}

public sealed class UserPreference : Entity, IUpdatable
{
    public Guid UserId { get; set; }
    public string Key { get; set; } = ""; // home.widgets | sidebar | theme.custom…
    public string ValueJson { get; set; } = "{}";
    public DateTimeOffset UpdatedAt { get; set; }
}

public sealed class Page : Entity, ISoftDelete, IUpdatable
{
    public Guid ProjectId { get; set; }
    public Guid WorkspaceId { get; set; }
    public string Title { get; set; } = "";
    public string ContentHtml { get; set; } = "";
    public string ContentText { get; set; } = "";
    public Guid? ParentId { get; set; }
    public double Position { get; set; } = 65535;
    public bool IsLocked { get; set; }
    public byte[]? CollabState { get; set; }
    public int CollabRevision { get; set; }
    public DateTimeOffset? CollabUpdatedAt { get; set; }
    public Guid? ShareId { get; set; }
    public DateTimeOffset? ArchivedAt { get; set; }
    public DateTimeOffset UpdatedAt { get; set; }
    public DateTimeOffset? DeletedAt { get; set; }
}

public sealed class PageVersion : Entity
{
    public Guid PageId { get; set; }
    public string Html { get; set; } = "";
    public string Text { get; set; } = "";
    public Guid? SavedBy { get; set; }
}

public sealed class IntakeItem : Entity, ISoftDelete, IUpdatable
{
    public Guid ProjectId { get; set; }
    public Guid WorkspaceId { get; set; }
    public int Sequence { get; set; }
    public string Title { get; set; } = "";
    public string DescriptionHtml { get; set; } = "";
    public string DescriptionText { get; set; } = "";
    public IntakeStatus Status { get; set; } = IntakeStatus.Pending;
    public string Priority { get; set; } = "None";
    public Guid? CreatedByUserId { get; set; }
    public string? CreatedByEmail { get; set; }
    public Guid? AcceptedItemId { get; set; }
    public DateTimeOffset UpdatedAt { get; set; }
    public DateTimeOffset? DeletedAt { get; set; }
}
