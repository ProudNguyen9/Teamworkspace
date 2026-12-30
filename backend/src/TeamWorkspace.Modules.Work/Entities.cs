using TeamWorkspace.SharedKernel;

namespace TeamWorkspace.Modules.Work;

public enum ProjectNetwork { Workspace, Private }
public enum ProjectKind { Software, Iot, Network }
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
    public ProjectKind Kind { get; set; } = ProjectKind.Software;
    public Guid? LeadId { get; set; }
    public DateTimeOffset? ArchivedAt { get; set; }
    public bool CyclesEnabled { get; set; } = true;
    public bool ModulesEnabled { get; set; } = true;
    public bool PagesEnabled { get; set; } = true;
    public bool ViewsEnabled { get; set; } = true;
    public bool IntakeEnabled { get; set; } = true;
    public bool RequireApprovalToComplete { get; set; }
    public EstimateScale EstimateScale { get; set; } = EstimateScale.Points;
    public Guid? SbProjectId { get; set; }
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
    public string? SbStatus { get; set; } // BACKLOG | TODO | IN_PROGRESS | REVIEW | DONE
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
    public Guid? MilestoneId { get; set; }
    public Guid? ReleaseId { get; set; }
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

// ============================ chức năng nâng cao ============================

public enum ApprovalStatus { Pending, Approved, Rejected }
public enum AutomationTrigger { ItemCreated, StateChanged, DueSoon, Overdue }
public enum AutomationAction { SetState, SetPriority, Assign, AddLabel, Archive, NotifyLead }
public enum RecurrenceFreq { Daily, Weekly, Monthly }
public enum CustomFieldType { Text, Number, Date, Select, Checkbox, Member }
public enum TemplateScope { Item, Page, Project }
public enum ReleaseStatus { Planned, Released, Archived }
public enum RepoProvider { GitHub, GitLab }

/// <summary>Quy tắc chuyển trạng thái: giới hạn vai trò tối thiểu được chuyển giữa 2 trạng thái.</summary>
public sealed class TransitionRule : Entity, ISoftDelete
{
    public Guid ProjectId { get; set; }
    public Guid? FromStateId { get; set; } // null = mọi trạng thái nguồn
    public Guid ToStateId { get; set; }
    public string MinRole { get; set; } = "lead"; // member | lead | admin
    public DateTimeOffset? DeletedAt { get; set; }
}

/// <summary>Yêu cầu phê duyệt trước khi hoàn tất công việc.</summary>
public sealed class ItemApproval : Entity
{
    public Guid ItemId { get; set; }
    public Guid ApproverId { get; set; }
    public ApprovalStatus Status { get; set; } = ApprovalStatus.Pending;
    public string? Note { get; set; }
    public Guid RequestedById { get; set; }
    public DateTimeOffset? DecidedAt { get; set; }
}

/// <summary>Quy tắc tự động: khi sự kiện xảy ra thì thực hiện hành động trên công việc.</summary>
public sealed class AutomationRule : Entity, ISoftDelete
{
    public Guid ProjectId { get; set; }
    public string Name { get; set; } = "";
    public AutomationTrigger Trigger { get; set; }
    public Guid? TriggerStateId { get; set; } // StateChanged: trạng thái đích
    public int? TriggerDays { get; set; }     // DueSoon: số ngày trước hạn
    public AutomationAction Action { get; set; }
    public Guid? ActionTargetId { get; set; } // stateId | userId | labelId
    public string? ActionValue { get; set; }  // tên priority khi Action=SetPriority
    public bool Enabled { get; set; } = true;
    public int Position { get; set; }
    public DateTimeOffset? DeletedAt { get; set; }
}

/// <summary>Lịch tạo công việc định kỳ — worker kiểm tra NextRunAt để sinh item.</summary>
public sealed class RecurringItem : Entity, ISoftDelete
{
    public Guid ProjectId { get; set; }
    public Guid WorkspaceId { get; set; }
    public string Title { get; set; } = "";
    public string PayloadJson { get; set; } = "{}"; // kindId, priority, descriptionHtml, assigneeIds, labelIds, moduleIds, estimatePoints
    public RecurrenceFreq Freq { get; set; } = RecurrenceFreq.Weekly;
    public int Interval { get; set; } = 1;
    public DateOnly? Until { get; set; }
    public DateTimeOffset NextRunAt { get; set; }
    public bool Active { get; set; } = true;
    public Guid? CreatedBy { get; set; }
    public DateTimeOffset? DeletedAt { get; set; }
}

/// <summary>Định nghĩa trường tùy chỉnh theo project / loại công việc.</summary>
public sealed class CustomFieldDef : Entity, ISoftDelete
{
    public Guid ProjectId { get; set; }
    public Guid? KindId { get; set; } // null = áp dụng cho mọi loại công việc
    public string Name { get; set; } = "";
    public CustomFieldType Type { get; set; } = CustomFieldType.Text;
    public string OptionsJson { get; set; } = "[]"; // danh sách lựa chọn cho Type=Select
    public bool Required { get; set; }
    public int Position { get; set; }
    public DateTimeOffset? DeletedAt { get; set; }
}

public sealed class CustomFieldValue : Entity
{
    public Guid ItemId { get; set; }
    public Guid FieldId { get; set; }
    public string ValueJson { get; set; } = "null"; // string | number | bool | "yyyy-MM-dd" | userId
}

/// <summary>Mẫu dùng lại: nội dung công việc / trang wiki / cấu hình project.</summary>
public sealed class WorkTemplate : Entity, ISoftDelete
{
    public Guid WorkspaceId { get; set; }
    public Guid? ProjectId { get; set; } // null = mẫu cấp workspace (VD: mẫu project)
    public TemplateScope Scope { get; set; }
    public string Name { get; set; } = "";
    public string PayloadJson { get; set; } = "{}";
    public Guid CreatedBy { get; set; }
    public DateTimeOffset? DeletedAt { get; set; }
}

/// <summary>Bản ghi giờ làm thực tế trên một công việc.</summary>
public sealed class Worklog : Entity
{
    public Guid ItemId { get; set; }
    public Guid UserId { get; set; }
    public int Minutes { get; set; }
    public DateOnly WorkDate { get; set; }
    public string Note { get; set; } = "";
}

/// <summary>Mốc bàn giao của project — nhóm công việc theo deadline lớn.</summary>
public sealed class Milestone : Entity, ISoftDelete
{
    public Guid ProjectId { get; set; }
    public Guid WorkspaceId { get; set; }
    public string Name { get; set; } = "";
    public string Description { get; set; } = "";
    public DateOnly? DueDate { get; set; }
    public int Position { get; set; }
    public string? SbStatus { get; set; } // read-only status mirrored from SkillBridge project_milestones
    public DateTimeOffset? DeletedAt { get; set; }
}

/// <summary>Phiên bản phát hành: gom công việc đã xong vào một lần release.</summary>
public sealed class Release : Entity, ISoftDelete
{
    public Guid ProjectId { get; set; }
    public Guid WorkspaceId { get; set; }
    public string Name { get; set; } = "";
    public string Version { get; set; } = "";
    public string NotesHtml { get; set; } = "";
    public ReleaseStatus Status { get; set; } = ReleaseStatus.Planned;
    public DateOnly? ReleaseDate { get; set; }
    public DateTimeOffset? DeletedAt { get; set; }
}

/// <summary>Kết nối repository GitHub/GitLab với project để đồng bộ issue.</summary>
public sealed class RepoConnection : Entity, ISoftDelete
{
    public Guid ProjectId { get; set; }
    public RepoProvider Provider { get; set; } = RepoProvider.GitHub;
    public string RepoUrl { get; set; } = ""; // https://github.com/org/repo | https://gitlab.com/org/repo
    public string? AccessToken { get; set; }  // PAT — tùy chọn, repo public không cần
    public string WebhookSecret { get; set; } = Hashes.RandomToken(24); // ký/xác thực webhook từ GitHub/GitLab
    public DateTimeOffset? LastSyncAt { get; set; }
    public DateTimeOffset? DeletedAt { get; set; }
}

/// <summary>Liên kết công việc ↔ issue trên hệ thống ngoài (github/gitlab).</summary>
public sealed class ItemExternalRef : Entity
{
    public Guid ItemId { get; set; }
    public string Provider { get; set; } = "github"; // github | gitlab
    public string ExternalKey { get; set; } = "";    // owner/repo#12 (issue) | owner/repo!12 (PR/MR) | owner/repo@abc1234 (commit)
    public string Url { get; set; } = "";
    public string Title { get; set; } = "";
    public string Kind { get; set; } = "issue";      // issue | pr | commit
    public string? Status { get; set; }              // open | merged | closed (PR/MR)
}

/// <summary>Liên kết biểu mẫu intake công khai — người ngoài workspace gửi yêu cầu không cần tài khoản.</summary>
public sealed class IntakeShare : Entity
{
    public Guid ProjectId { get; set; }
    public string Token { get; set; } = Hashes.RandomToken(16);
    public bool Enabled { get; set; } = true;
    public bool RequireEmail { get; set; } = true;
    public bool AllowPriority { get; set; } = true;
}
