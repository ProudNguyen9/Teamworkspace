using TeamWorkspace.SharedKernel;

namespace TeamWorkspace.Modules.Workspaces;

public enum WsRole { Guest = 10, Member = 20, Admin = 30, Owner = 40 }
public enum ProjectRole { Viewer = 10, Member = 20, Lead = 30 }

public sealed class Workspace : Entity, ISoftDelete, IUpdatable
{
    public string Name { get; set; } = "";
    public string Slug { get; set; } = "";
    public string Description { get; set; } = "";
    public string? LogoUrl { get; set; }
    public string Timezone { get; set; } = "Asia/Ho_Chi_Minh";
    public Guid OwnerId { get; set; }
    public Guid? SbCompanyId { get; set; }
    public DateTimeOffset UpdatedAt { get; set; }
    public DateTimeOffset? DeletedAt { get; set; }
}

public sealed class WorkspaceMember : Entity, ISoftDelete
{
    public Guid WorkspaceId { get; set; }
    public Guid UserId { get; set; }
    public WsRole Role { get; set; } = WsRole.Member;
    public Guid? InvitedBy { get; set; }
    public DateTimeOffset? DeletedAt { get; set; }
}

/// <summary>Membership của project — project entity nằm ở module Work, ở đây chỉ giữ khóa.</summary>
public sealed class ProjectMember : Entity, ISoftDelete
{
    public Guid ProjectId { get; set; }
    public Guid WorkspaceId { get; set; }
    public Guid UserId { get; set; }
    public ProjectRole Role { get; set; } = ProjectRole.Member;
    public Guid? AddedBy { get; set; }
    public DateTimeOffset? DeletedAt { get; set; }
}

public sealed class Invite : Entity
{
    public Guid WorkspaceId { get; set; }
    public Guid? ProjectId { get; set; }
    public string Email { get; set; } = "";
    public string Token { get; set; } = "";
    public WsRole Role { get; set; } = WsRole.Member;
    public ProjectRole ProjectRole { get; set; } = ProjectRole.Member;
    public Guid InvitedBy { get; set; }
    public DateTimeOffset ExpiresAt { get; set; }
    public DateTimeOffset? AcceptedAt { get; set; }
    public DateTimeOffset? DeclinedAt { get; set; }
}

public enum TeamMemberRole { Member = 10, Lead = 20 }

/// <summary>Team — nhóm người trong workspace, gán việc theo team thay vì từng cá nhân.</summary>
public sealed class Team : Entity, ISoftDelete, IUpdatable
{
    public Guid WorkspaceId { get; set; }
    public string Name { get; set; } = "";
    public string Description { get; set; } = "";
    public string Color { get; set; } = "#AB1F24";
    public string Icon { get; set; } = "";
    public DateTimeOffset UpdatedAt { get; set; }
    public DateTimeOffset? DeletedAt { get; set; }
}

public sealed class TeamMember : Entity
{
    public Guid TeamId { get; set; }
    public Guid UserId { get; set; }
    public TeamMemberRole Role { get; set; } = TeamMemberRole.Member;
}

// ============================ cấu trúc liên dự án ============================

public enum InitiativeStatus { Planned, Active, Completed, Archived }

/// <summary>Mục tiêu liên dự án (initiative): gắn nhiều project vào một mục tiêu chung của workspace.</summary>
public sealed class Initiative : Entity, ISoftDelete, IUpdatable
{
    public Guid WorkspaceId { get; set; }
    public string Name { get; set; } = "";
    public string DescriptionHtml { get; set; } = "";
    public Guid? OwnerId { get; set; }
    public InitiativeStatus Status { get; set; } = InitiativeStatus.Planned;
    public DateOnly? TargetDate { get; set; }
    public DateTimeOffset UpdatedAt { get; set; }
    public DateTimeOffset? DeletedAt { get; set; }
}

public sealed class InitiativeProject : Entity
{
    public Guid InitiativeId { get; set; }
    public Guid ProjectId { get; set; }
}

/// <summary>Không gian nhóm liên dự án: gom các project của cùng một nhóm/ngành để xem chung.</summary>
public sealed class Teamspace : Entity, ISoftDelete, IUpdatable
{
    public Guid WorkspaceId { get; set; }
    public string Name { get; set; } = "";
    public string Description { get; set; } = "";
    public string Icon { get; set; } = "layers";
    public string Color { get; set; } = "#ab1f24";
    public int Position { get; set; }
    public DateTimeOffset UpdatedAt { get; set; }
    public DateTimeOffset? DeletedAt { get; set; }
}

public sealed class TeamspaceProject : Entity
{
    public Guid TeamspaceId { get; set; }
    public Guid ProjectId { get; set; }
}

/// <summary>Dashboard tùy chỉnh: bố cục widget do người dùng tự sắp xếp.</summary>
public sealed class Dashboard : Entity, ISoftDelete, IUpdatable
{
    public Guid WorkspaceId { get; set; }
    public string Name { get; set; } = "";
    public string LayoutJson { get; set; } = "[]"; // [{id,type,title,span,config}]
    public Guid OwnerId { get; set; }
    public bool IsShared { get; set; }
    public DateTimeOffset UpdatedAt { get; set; }
    public DateTimeOffset? DeletedAt { get; set; }
}
