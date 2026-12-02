using TeamWorkspace.SharedKernel;

namespace TeamWorkspace.Modules.Work;

public enum ProjectNetwork { Workspace, Private }
public enum StateGroup { Backlog, Unstarted, Started, Completed, Cancelled }
public enum Priority { None, Low, Medium, High, Urgent }
public enum ModuleStatus { Backlog, Planned, InProgress, Paused, Completed, Cancelled }
public enum RelationType { Relates, Duplicate, Blocking, BlockedBy }
public enum EstimateScale { None, Points, Fibonacci, Linear, Time }

public sealed class Project : Entity, ISoftDelete, IUpdatable
{
    public Guid WorkspaceId { get; set; }
    public string Name { get; set; } = "";
    public string Key { get; set; } = ""; // ví dụ WEB — hiển thị WEB-12
    public string Description { get; set; } = "";
    public string? CoverUrl { get; set; }
    public string Icon { get; set; } = "folder";
    public string Color { get; set; } = "#ab1f24";
    public ProjectNetwork Network { get; set; } = ProjectNetwork.Workspace;
    public Guid? LeadId { get; set; }
    public DateTimeOffset? ArchivedAt { get; set; }
    public bool CyclesEnabled { get; set; } = true;
    public bool ModulesEnabled { get; set; } = true;
    public bool PagesEnabled { get; set; } = true;
    public bool ViewsEnabled { get; set; } = true;
    public bool IntakeEnabled { get; set; } = true;
    public EstimateScale EstimateScale { get; set; } = EstimateScale.Points;
    public DateTimeOffset UpdatedAt { get; set; }
    public DateTimeOffset? DeletedAt { get; set; }
}

public sealed class WorkflowState : Entity, ISoftDelete
{
    public Guid ProjectId { get; set; }
    public Guid WorkspaceId { get; set; }
    public string Name { get; set; } = "";
    public string Color { get; set; } = "#8a8f98";
    public StateGroup Group { get; set; } = StateGroup.Unstarted;
    public int Position { get; set; }
    public bool IsDefault { get; set; }
    public DateTimeOffset? DeletedAt { get; set; }
}

public sealed class Label : Entity, ISoftDelete
{
    public Guid ProjectId { get; set; }
    public string Name { get; set; } = "";
    public string Color { get; set; } = "#ab1f24";
    public DateTimeOffset? DeletedAt { get; set; }
}

/// <summary>Loại công việc: Task/Bug/Feature… seed mặc định khi tạo project.</summary>
public sealed class ItemKind : Entity, ISoftDelete
{
    public Guid ProjectId { get; set; }
    public string Name { get; set; } = "";
    public string Icon { get; set; } = "task";
    public string Color { get; set; } = "#46505c";
    public bool IsDefault { get; set; }
    public DateTimeOffset? DeletedAt { get; set; }
}

public sealed class Sprint : Entity, ISoftDelete, IUpdatable
{
    public Guid ProjectId { get; set; }
    public Guid WorkspaceId { get; set; }
    public string Name { get; set; } = "";
    public string Description { get; set; } = "";
    public DateOnly? StartDate { get; set; }
    public DateOnly? EndDate { get; set; }
    public int Position { get; set; }
    public DateTimeOffset? ArchivedAt { get; set; }
    public DateTimeOffset UpdatedAt { get; set; }
    public DateTimeOffset? DeletedAt { get; set; }
}

public sealed class Module : Entity, ISoftDelete, IUpdatable
{
    public Guid ProjectId { get; set; }
    public Guid WorkspaceId { get; set; }
    public string Name { get; set; } = "";
    public string Description { get; set; } = "";
    public ModuleStatus Status { get; set; } = ModuleStatus.Backlog;
    public DateOnly? StartDate { get; set; }
    public DateOnly? TargetDate { get; set; }
    public Guid? LeadId { get; set; }
    public DateTimeOffset? ArchivedAt { get; set; }
    public DateTimeOffset UpdatedAt { get; set; }
    public DateTimeOffset? DeletedAt { get; set; }
}

public sealed class ModuleLink : Entity, ISoftDelete
{
    public Guid ModuleId { get; set; }
    public string Title { get; set; } = "";
    public string Url { get; set; } = "";
    public DateTimeOffset? DeletedAt { get; set; }
}

public sealed class WorkItem : Entity, ISoftDelete, IUpdatable
{
    public Guid ProjectId { get; set; }
    public Guid WorkspaceId { get; set; }
    public int Sequence { get; set; } // cùng Key project → mã hiển thị WEB-12
    public string Title { get; set; } = "";
    public string DescriptionHtml { get; set; } = "";
    public string DescriptionText { get; set; } = "";
    public Guid StateId { get; set; }
    public Guid? KindId { get; set; }
    public Priority Priority { get; set; } = Priority.None;
    public Guid? ParentId { get; set; }
    public DateOnly? StartDate { get; set; }
    public DateOnly? DueDate { get; set; }
    public int? EstimatePoints { get; set; }
    public Guid? SprintId { get; set; }
    public Guid? TeamId { get; set; }
    public double SortOrder { get; set; } = 65535;
    public bool IsDraft { get; set; }
    public Guid? CreatedBy { get; set; }
    public DateTimeOffset? CompletedAt { get; set; }
    public DateTimeOffset? ArchivedAt { get; set; }
    public DateTimeOffset UpdatedAt { get; set; }
    public DateTimeOffset? DeletedAt { get; set; }
}

public sealed class WorkItemAssignee : Entity
{
    public Guid ItemId { get; set; }
    public Guid UserId { get; set; }
}

public sealed class WorkItemLabel : Entity
{
    public Guid ItemId { get; set; }
    public Guid LabelId { get; set; }
}

public sealed class WorkItemModule : Entity
{
    public Guid ItemId { get; set; }
    public Guid ModuleId { get; set; }
}

public sealed class Comment : Entity, ISoftDelete
{
    public Guid ItemId { get; set; }
    public Guid AuthorId { get; set; }
    public string BodyHtml { get; set; } = "";
    public string BodyText { get; set; } = "";
    public Guid? ParentId { get; set; }
    public DateTimeOffset? EditedAt { get; set; }
    public DateTimeOffset? DeletedAt { get; set; }
}

public sealed class Reaction : Entity
{
    public string TargetType { get; set; } = "item"; // item | comment
    public Guid TargetId { get; set; }
    public Guid UserId { get; set; }
    public string Emoji { get; set; } = "";
}

public sealed class ItemLink : Entity, ISoftDelete
{
    public Guid ItemId { get; set; }
    public string Title { get; set; } = "";
    public string Url { get; set; } = "";
    public DateTimeOffset? DeletedAt { get; set; }
}

public sealed class ItemRelation : Entity
{
    public Guid ItemId { get; set; }
    public Guid OtherItemId { get; set; }
    public RelationType Type { get; set; } = RelationType.Relates;
}

public sealed class ItemSubscriber : Entity
{
    public Guid ItemId { get; set; }
    public Guid UserId { get; set; }
}

public sealed class ItemActivity : Entity
{
    public Guid ItemId { get; set; }
    public Guid? ActorId { get; set; }
    public string Action { get; set; } = ""; // created | updated | archived | restored | commented…
    public string? Field { get; set; }
    public string? OldValue { get; set; }
    public string? NewValue { get; set; }
}

public sealed class DescriptionVersion : Entity
{
    public Guid ItemId { get; set; }
    public string Html { get; set; } = "";
    public string Text { get; set; } = "";
    public Guid? SavedBy { get; set; }
}

public sealed class SavedView : Entity, ISoftDelete, IUpdatable
{
    public Guid WorkspaceId { get; set; }
    public Guid? ProjectId { get; set; } // null = view cấp workspace
    public string Name { get; set; } = "";
    public string FiltersJson { get; set; } = "{}";
    public string DisplayJson { get; set; } = "{}";
    public bool IsShared { get; set; }
    public Guid OwnerId { get; set; }
    public double Position { get; set; } = 65535;
    public DateTimeOffset UpdatedAt { get; set; }
    public DateTimeOffset? DeletedAt { get; set; }
}
