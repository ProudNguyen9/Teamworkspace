namespace TeamWorkspace.Modules.SkillBridgeLink;

// ============================ READ-ONLY dbo ENTITIES ============================

public sealed class SbUser
{
    public Guid Id { get; set; }
    public string Email { get; set; } = "";
    public string NormalizedEmail { get; set; } = "";
    public string DisplayName { get; set; } = "";
    public bool EmailVerified { get; set; }
    public bool IsActive { get; set; }
    public DateTimeOffset CreatedAt { get; set; }
}

public sealed class SbRole
{
    public Guid Id { get; set; }
    public string Name { get; set; } = "";
    public string NormalizedName { get; set; } = "";
}

public sealed class SbUserRole
{
    public Guid UserId { get; set; }
    public Guid RoleId { get; set; }
}

public sealed class SbStudentProfile
{
    public Guid Id { get; set; }
    public Guid UserId { get; set; }
    public string? StudentCode { get; set; }
    public string? AvatarUrl { get; set; }
    public string? PhoneNumber { get; set; }
}

public sealed class SbLecturerProfile
{
    public Guid Id { get; set; }
    public Guid UserId { get; set; }
    public string? LecturerCode { get; set; }
    public string? AvatarUrl { get; set; }
    public string? PhoneNumber { get; set; }
}

public sealed class SbLecturerAssignment
{
    public Guid Id { get; set; }
    public Guid LecturerId { get; set; }
    public Guid ProjectId { get; set; }
    public string Role { get; set; } = "";
    public string Status { get; set; } = "";
    public DateTimeOffset AssignedAt { get; set; }
    public DateTimeOffset? AcceptedAt { get; set; }
    public DateTimeOffset? EndedAt { get; set; }
}

public sealed class SbCompany
{
    public Guid Id { get; set; }
    public string Name { get; set; } = "";
    public string Slug { get; set; } = "";
    public string? TaxCode { get; set; }
    public string? Description { get; set; }
    public string? LogoUrl { get; set; }
    public bool IsActive { get; set; }
}

public sealed class SbCompanyMember
{
    public Guid CompanyId { get; set; }
    public Guid UserId { get; set; }
    public string Role { get; set; } = "";
    public string? Title { get; set; }
}

public sealed class SbProject
{
    public Guid Id { get; set; }
    public Guid CompanyId { get; set; }
    public string Code { get; set; } = "";
    public string Title { get; set; } = "";
    public string Slug { get; set; } = "";
    public string? Summary { get; set; }
    public string Status { get; set; } = "";
    public string Kind { get; set; } = "SOFTWARE";
    public bool IsActive { get; set; }
}

public sealed class SbProjectMember
{
    public Guid Id { get; set; }
    public Guid ProjectId { get; set; }
    public Guid StudentId { get; set; }
    public string Role { get; set; } = "";
    public bool IsActive { get; set; }
    public DateTimeOffset CreatedAt { get; set; }
}

public sealed class SbProjectMilestone
{
    public Guid Id { get; set; }
    public Guid ProjectId { get; set; }
    public string Title { get; set; } = "";
    public string? Description { get; set; }
    public int Sequence { get; set; }
    public DateTimeOffset DueAt { get; set; }
    public string Status { get; set; } = "";
}

public sealed class SbWorkspaceSettings
{
    public Guid Id { get; set; }
    public Guid ProjectId { get; set; }
    public bool MembersCanCreateTasks { get; set; } = true;
    public bool MembersCanScheduleMeetings { get; set; } = true;
    public string? WorkingAgreement { get; set; }
}

// ============================ READ/WRITE PROJECTED & LINK dbo ENTITIES ============================

public sealed class SbProjectTask
{
    public Guid Id { get; set; }
    public Guid ProjectId { get; set; }
    public string Title { get; set; } = "";
    public string? Description { get; set; }
    public string Status { get; set; } = "BACKLOG";
    public string Priority { get; set; } = "MEDIUM";
    public Guid? AssigneeStudentId { get; set; }
    public DateTimeOffset? DueAt { get; set; }
    public int SortOrder { get; set; }
    public Guid Version { get; set; }
    public bool IsDeleted { get; set; }
    public DateTimeOffset CreatedAt { get; set; }
    public DateTimeOffset? UpdatedAt { get; set; }
}

public sealed class SbProjectTaskAssignee
{
    public Guid ProjectTaskId { get; set; }
    public Guid StudentId { get; set; }
    public DateTimeOffset AssignedAt { get; set; }
    public Guid? AssignedByUserId { get; set; }
}

public sealed class SbTaskComment
{
    public Guid Id { get; set; }
    public Guid ProjectTaskId { get; set; }
    public Guid AuthorUserId { get; set; }
    public string Content { get; set; } = "";
    public DateTimeOffset CreatedAt { get; set; }
    public DateTimeOffset? UpdatedAt { get; set; }
}

public sealed class SbTaskChecklistItem
{
    public Guid Id { get; set; }
    public Guid ProjectTaskId { get; set; }
    public string Title { get; set; } = "";
    public bool IsCompleted { get; set; }
    public int SortOrder { get; set; }
    public DateTimeOffset CreatedAt { get; set; }
    public DateTimeOffset? UpdatedAt { get; set; }
}

public sealed class SbProjectActivity
{
    public Guid Id { get; set; }
    public Guid ProjectId { get; set; }
    public string EventType { get; set; } = "";
    public Guid? ActorUserId { get; set; }
    public string? MetadataJson { get; set; }
    public DateTimeOffset CreatedAt { get; set; }
    public DateTimeOffset? UpdatedAt { get; set; }
}

public sealed class SbWorkspaceLink
{
    public Guid ProjectId { get; set; }
    public string TwWorkspaceSlug { get; set; } = "";
    public Guid TwProjectId { get; set; }
    public DateTimeOffset LinkedAt { get; set; }
    public string Status { get; set; } = "ACTIVE"; // ACTIVE | ARCHIVED
}
