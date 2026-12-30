using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using TeamWorkspace.Modules.Collab;
using TeamWorkspace.Modules.Identity;
using TeamWorkspace.Modules.IotLab;
using TeamWorkspace.Modules.NetLab;
using TeamWorkspace.Modules.Platform;
using TeamWorkspace.Modules.SkillBridgeLink;
using TeamWorkspace.Modules.Work;
using TeamWorkspace.Modules.Workspaces;
using TeamWorkspace.SharedKernel;

namespace TeamWorkspace.Tests;

public sealed class SchemaAndSyncTests
{
    private static readonly IModule[] Modules =
    [
        new IdentityModule(),
        new WorkspacesModule(),
        new WorkModule(),
        new CollabModule(),
        new PlatformModule(),
        new IotLabModule(),
        new NetLabModule(),
        new SkillBridgeLinkModule(),
    ];

    private sealed class FixedUser(Guid? userId) : ICurrentUser
    {
        public Guid? UserId => userId;
        public Guid RequiredUserId => userId ?? Guid.Empty;
        public Guid? SessionId => null;
        public bool IsSystemAdmin => false;
    }

    private sealed class DummyHttpClientFactory : IHttpClientFactory
    {
        public HttpClient CreateClient(string name) => new();
    }

    [Fact]
    public async Task Shared_schema_contract_and_multi_assignee_projection_reconcile_cleanly()
    {
        var dbName = "DNTUSbSyncTest_" + Guid.NewGuid().ToString("N")[..8];
        var connStr = $"Server=(localdb)\\MSSQLLocalDB;Database={dbName};Trusted_Connection=True;Encrypt=False;TrustServerCertificate=True";
        var opts = new IntegrationOptions { Mode = IntegrationMode.SkillBridge };

        var leaderUserId = Guid.NewGuid();
        var memberUserId = Guid.NewGuid();
        var lecturerUserId = Guid.NewGuid();
        var companyUserId = Guid.NewGuid();
        var leaderStudentId = Guid.NewGuid();
        var memberStudentId = Guid.NewGuid();
        var lecturerProfileId = Guid.NewGuid();
        var companyId = Guid.NewGuid();
        var sbProjectId = Guid.NewGuid();
        var legacyTaskId = Guid.NewGuid();
        var roleStudentId = Guid.NewGuid();
        var roleLecturerId = Guid.NewGuid();
        var roleCompanyId = Guid.NewGuid();

        var dbOptions = new DbContextOptionsBuilder<TwDbContext>()
            .UseSqlServer(connStr, b => b.MigrationsHistoryTable(TwDbContext.MigrationsHistoryTable, TwDbContext.Schema))
            .Options;

        var hook = new SkillBridgeProjectionHook(
            new FixedUser(leaderUserId),
            opts,
            new DummyHttpClientFactory(),
            NullLogger<SkillBridgeProjectionHook>.Instance);

        await using var db = new TwDbContext(dbOptions, Modules, hook);
        try
        {
            await db.Database.EnsureCreatedAsync();

            // Create minimal exact SkillBridge dbo schema matching Skill_Bridge_Backend configurations
            var createSbSql = """
                CREATE TABLE [dbo].[users] ([Id] uniqueidentifier NOT NULL PRIMARY KEY, [Email] nvarchar(320) NOT NULL, [NormalizedEmail] nvarchar(320) NOT NULL, [DisplayName] nvarchar(200) NOT NULL, [EmailVerified] bit NOT NULL, [IsActive] bit NOT NULL, [CreatedAt] datetimeoffset NOT NULL);
                CREATE TABLE [dbo].[roles] ([Id] uniqueidentifier NOT NULL PRIMARY KEY, [Name] nvarchar(100) NOT NULL, [NormalizedName] nvarchar(100) NOT NULL);
                CREATE TABLE [dbo].[user_roles] ([UserId] uniqueidentifier NOT NULL, [RoleId] uniqueidentifier NOT NULL, PRIMARY KEY ([UserId], [RoleId]));
                CREATE TABLE [dbo].[student_profiles] ([Id] uniqueidentifier NOT NULL PRIMARY KEY, [UserId] uniqueidentifier NOT NULL, [StudentCode] nvarchar(32) NULL, [AvatarUrl] nvarchar(500) NULL, [PhoneNumber] nvarchar(20) NULL);
                CREATE TABLE [dbo].[lecturer_profiles] ([Id] uniqueidentifier NOT NULL PRIMARY KEY, [UserId] uniqueidentifier NOT NULL, [LecturerCode] nvarchar(32) NULL, [AvatarUrl] nvarchar(500) NULL, [PhoneNumber] nvarchar(20) NULL);
                CREATE TABLE [dbo].[companies] ([Id] uniqueidentifier NOT NULL PRIMARY KEY, [Name] nvarchar(200) NOT NULL, [Slug] nvarchar(220) NOT NULL, [TaxCode] nvarchar(20) NULL, [Description] nvarchar(2000) NULL, [LogoUrl] nvarchar(500) NULL, [IsActive] bit NOT NULL);
                CREATE TABLE [dbo].[company_members] ([CompanyId] uniqueidentifier NOT NULL, [UserId] uniqueidentifier NOT NULL, [Role] nvarchar(20) NOT NULL, [Title] nvarchar(100) NULL, PRIMARY KEY ([CompanyId], [UserId]));
                CREATE TABLE [dbo].[projects] ([Id] uniqueidentifier NOT NULL PRIMARY KEY, [CompanyId] uniqueidentifier NOT NULL, [Code] nvarchar(20) NOT NULL, [Title] nvarchar(200) NOT NULL, [Slug] nvarchar(220) NOT NULL, [Summary] nvarchar(500) NULL, [Status] nvarchar(20) NOT NULL, [Kind] nvarchar(20) NOT NULL DEFAULT 'SOFTWARE', [IsActive] bit NOT NULL);
                CREATE TABLE [dbo].[project_members] ([Id] uniqueidentifier NOT NULL PRIMARY KEY, [ProjectId] uniqueidentifier NOT NULL, [StudentId] uniqueidentifier NOT NULL, [Role] nvarchar(16) NOT NULL, [IsActive] bit NOT NULL, [CreatedAt] datetimeoffset NOT NULL);
                CREATE TABLE [dbo].[lecturer_assignments] ([Id] uniqueidentifier NOT NULL PRIMARY KEY, [LecturerId] uniqueidentifier NOT NULL, [ProjectId] uniqueidentifier NOT NULL, [Role] nvarchar(20) NOT NULL, [Status] nvarchar(20) NOT NULL, [AssignedAt] datetimeoffset NOT NULL, [AcceptedAt] datetimeoffset NULL, [EndedAt] datetimeoffset NULL);
                CREATE TABLE [dbo].[project_milestones] ([Id] uniqueidentifier NOT NULL PRIMARY KEY, [ProjectId] uniqueidentifier NOT NULL, [Title] nvarchar(300) NOT NULL, [Description] nvarchar(4000) NULL, [Sequence] int NOT NULL, [DueAt] datetimeoffset NOT NULL, [Status] nvarchar(20) NOT NULL);
                CREATE TABLE [dbo].[workspace_settings] ([Id] uniqueidentifier NOT NULL PRIMARY KEY, [ProjectId] uniqueidentifier NOT NULL, [MembersCanCreateTasks] bit NOT NULL, [MembersCanScheduleMeetings] bit NOT NULL, [WorkingAgreement] nvarchar(2000) NULL);
                CREATE TABLE [dbo].[project_tasks] ([Id] uniqueidentifier NOT NULL PRIMARY KEY, [ProjectId] uniqueidentifier NOT NULL, [Title] nvarchar(300) NOT NULL, [Description] nvarchar(4000) NULL, [Status] nvarchar(16) NOT NULL, [Priority] nvarchar(16) NOT NULL, [AssigneeStudentId] uniqueidentifier NULL, [DueAt] datetimeoffset NULL, [SortOrder] int NOT NULL, [Version] uniqueidentifier NOT NULL, [IsDeleted] bit NOT NULL, [CreatedAt] datetimeoffset NOT NULL, [UpdatedAt] datetimeoffset NOT NULL);
                CREATE TABLE [dbo].[project_task_assignees] ([ProjectTaskId] uniqueidentifier NOT NULL, [StudentId] uniqueidentifier NOT NULL, [AssignedAt] datetimeoffset NOT NULL, [AssignedByUserId] uniqueidentifier NULL, PRIMARY KEY ([ProjectTaskId], [StudentId]));
                CREATE TABLE [dbo].[task_comments] ([Id] uniqueidentifier NOT NULL PRIMARY KEY, [ProjectTaskId] uniqueidentifier NOT NULL, [AuthorUserId] uniqueidentifier NOT NULL, [Content] nvarchar(4000) NOT NULL, [CreatedAt] datetimeoffset NOT NULL, [UpdatedAt] datetimeoffset NOT NULL);
                CREATE TABLE [dbo].[task_checklist_items] ([Id] uniqueidentifier NOT NULL PRIMARY KEY, [ProjectTaskId] uniqueidentifier NOT NULL, [Title] nvarchar(300) NOT NULL, [IsCompleted] bit NOT NULL, [SortOrder] int NOT NULL, [CreatedAt] datetimeoffset NOT NULL, [UpdatedAt] datetimeoffset NOT NULL);
                CREATE TABLE [dbo].[project_activities] ([Id] uniqueidentifier NOT NULL PRIMARY KEY, [ProjectId] uniqueidentifier NOT NULL, [EventType] nvarchar(100) NOT NULL, [ActorUserId] uniqueidentifier NULL, [MetadataJson] nvarchar(max) NULL, [CreatedAt] datetimeoffset NOT NULL, [UpdatedAt] datetimeoffset NOT NULL);
                CREATE TABLE [dbo].[workspace_links] ([ProjectId] uniqueidentifier NOT NULL PRIMARY KEY, [TwWorkspaceSlug] nvarchar(100) NOT NULL, [TwProjectId] uniqueidentifier NOT NULL, [LinkedAt] datetimeoffset NOT NULL, [Status] nvarchar(16) NOT NULL);
                """;
            await db.Database.ExecuteSqlRawAsync(createSbSql);

            var now = DateTimeOffset.UtcNow;
            db.Set<SbRole>().AddRange(
                new SbRole { Id = roleStudentId, Name = "STUDENT", NormalizedName = "STUDENT" },
                new SbRole { Id = roleLecturerId, Name = "LECTURER", NormalizedName = "LECTURER" },
                new SbRole { Id = roleCompanyId, Name = "COMPANY", NormalizedName = "COMPANY" });
            db.Set<SbUser>().AddRange(
                new SbUser { Id = leaderUserId, Email = "sv1@test.local", NormalizedEmail = "SV1@TEST.LOCAL", DisplayName = "SV Leader", EmailVerified = true, IsActive = true, CreatedAt = now },
                new SbUser { Id = memberUserId, Email = "sv2@test.local", NormalizedEmail = "SV2@TEST.LOCAL", DisplayName = "SV Member", EmailVerified = true, IsActive = true, CreatedAt = now },
                new SbUser { Id = lecturerUserId, Email = "gv@test.local", NormalizedEmail = "GV@TEST.LOCAL", DisplayName = "GVHD", EmailVerified = true, IsActive = true, CreatedAt = now },
                new SbUser { Id = companyUserId, Email = "dn@test.local", NormalizedEmail = "DN@TEST.LOCAL", DisplayName = "DN", EmailVerified = true, IsActive = true, CreatedAt = now });
            db.Set<SbUserRole>().AddRange(
                new SbUserRole { UserId = leaderUserId, RoleId = roleStudentId },
                new SbUserRole { UserId = memberUserId, RoleId = roleStudentId },
                new SbUserRole { UserId = lecturerUserId, RoleId = roleLecturerId },
                new SbUserRole { UserId = companyUserId, RoleId = roleCompanyId });
            db.Set<SbStudentProfile>().AddRange(
                new SbStudentProfile { Id = leaderStudentId, UserId = leaderUserId, StudentCode = "SV001" },
                new SbStudentProfile { Id = memberStudentId, UserId = memberUserId, StudentCode = "SV002" });
            db.Set<SbLecturerProfile>().Add(new SbLecturerProfile { Id = lecturerProfileId, UserId = lecturerUserId, LecturerCode = "GV001" });
            db.Set<SbCompany>().Add(new SbCompany { Id = companyId, Name = "DNTU Lab", Slug = "dntu-lab", IsActive = true });
            db.Set<SbCompanyMember>().Add(new SbCompanyMember { CompanyId = companyId, UserId = companyUserId, Role = "OWNER" });
            db.Set<SbProject>().Add(new SbProject { Id = sbProjectId, CompanyId = companyId, Code = "PRJ01", Title = "Đồ án Sync", Slug = "do-an-sync", Status = "IN_PROGRESS", Kind = "NETWORK", IsActive = true });
            db.Set<SbProjectMember>().AddRange(
                new SbProjectMember { Id = Guid.NewGuid(), ProjectId = sbProjectId, StudentId = leaderStudentId, Role = "LEADER", IsActive = true, CreatedAt = now },
                new SbProjectMember { Id = Guid.NewGuid(), ProjectId = sbProjectId, StudentId = memberStudentId, Role = "STUDENT", IsActive = true, CreatedAt = now });
            db.Set<SbLecturerAssignment>().Add(new SbLecturerAssignment { Id = Guid.NewGuid(), LecturerId = lecturerProfileId, ProjectId = sbProjectId, Role = "SUPERVISOR", Status = "ACTIVE", AssignedAt = now, AcceptedAt = now });
            db.Set<SbProjectMilestone>().Add(new SbProjectMilestone { Id = Guid.NewGuid(), ProjectId = sbProjectId, Title = "Mốc 1", Sequence = 1, DueAt = now.AddDays(14), Status = "IN_PROGRESS" });
            db.Set<SbProjectTask>().Add(new SbProjectTask
            {
                Id = legacyTaskId, ProjectId = sbProjectId, Title = "Task cũ trước khi liên kết",
                Status = "TODO", Priority = "HIGH", AssigneeStudentId = leaderStudentId,
                SortOrder = 0, Version = Guid.CreateVersion7(), IsDeleted = false, CreatedAt = now, UpdatedAt = now,
            });
            await db.SaveChangesAsync();

            // 1. Reconcile twice — verify idempotency + workspace_links + roles (Decision A3) + initial import
            var reconciler = new SkillBridgeReconciler(db, NullLogger<SkillBridgeReconciler>.Instance);
            var sum1 = await reconciler.ReconcileAsync();
            var sum2 = await reconciler.ReconcileAsync();

            Assert.Equal(1, sum1.ProjectsLinked);
            Assert.Equal(1, sum1.ImportedTasks);
            Assert.Equal(0, sum2.ProjectsLinked);

            var link = await db.Set<SbWorkspaceLink>().AsNoTracking().FirstAsync(l => l.ProjectId == sbProjectId);
            Assert.Equal("ACTIVE", link.Status);

            var lecturerRole = await db.Set<ProjectMember>().AsNoTracking().FirstAsync(m => m.ProjectId == link.TwProjectId && m.UserId == lecturerUserId);
            Assert.Equal(ProjectRole.Member, lecturerRole.Role);

            // 2. Create a WorkItem with TWO student assignees + child checklist + comment
            var twProj = await db.Set<Project>().AsNoTracking().FirstAsync(p => p.Id == link.TwProjectId);
            Assert.Equal(ProjectKind.Network, twProj.Kind);
            Assert.Equal("server", twProj.Icon);
            var states = await db.Set<WorkflowState>().AsNoTracking().Where(s => s.ProjectId == twProj.Id).ToListAsync();
            var inProg = states.First(s => s.SbStatus == "IN_PROGRESS");
            var done = states.First(s => s.SbStatus == "DONE");

            var newItem = new WorkItem
            {
                Id = Guid.NewGuid(),
                ProjectId = twProj.Id,
                WorkspaceId = twProj.WorkspaceId,
                Sequence = 99,
                Title = "Task mới từ TeamWorkspace",
                DescriptionText = "Mô tả chi tiết",
                StateId = inProg.Id,
                Priority = Priority.Urgent,
                DueDate = DateOnly.FromDateTime(DateTime.UtcNow.AddDays(5)),
                SortOrder = 10,
            };
            db.Set<WorkItem>().Add(newItem);
            db.Set<WorkItemAssignee>().Add(new WorkItemAssignee { Id = Guid.NewGuid(), ItemId = newItem.Id, UserId = leaderUserId, CreatedAt = now });
            db.Set<WorkItemAssignee>().Add(new WorkItemAssignee { Id = Guid.NewGuid(), ItemId = newItem.Id, UserId = memberUserId, CreatedAt = now.AddSeconds(1) });
            db.Set<WorkItem>().Add(new WorkItem
            {
                Id = Guid.NewGuid(), ProjectId = twProj.Id, WorkspaceId = twProj.WorkspaceId,
                Sequence = 100, Title = "Subtask checklist", StateId = done.Id, ParentId = newItem.Id, SortOrder = 1,
            });
            db.Set<Comment>().Add(new Comment
            {
                Id = Guid.NewGuid(), ItemId = newItem.Id, AuthorId = leaderUserId, BodyHtml = "<p>Hello sync</p>", BodyText = "Hello sync",
            });
            await db.SaveChangesAsync();

            // Verify projected rows in dbo
            var projectedTask = await db.Set<SbProjectTask>().AsNoTracking().FirstAsync(t => t.Id == newItem.Id);
            Assert.Equal("IN_PROGRESS", projectedTask.Status);
            Assert.Equal("URGENT", projectedTask.Priority);
            Assert.Equal(leaderStudentId, projectedTask.AssigneeStudentId);

            var projectedAssignees = await db.Set<SbProjectTaskAssignee>().AsNoTracking()
                .Where(a => a.ProjectTaskId == newItem.Id).Select(a => a.StudentId).ToListAsync();
            Assert.Equal(2, projectedAssignees.Count);
            Assert.Contains(leaderStudentId, projectedAssignees);
            Assert.Contains(memberStudentId, projectedAssignees);

            Assert.True(await db.Set<SbTaskChecklistItem>().AsNoTracking().AnyAsync(c => c.ProjectTaskId == newItem.Id && c.IsCompleted));
            Assert.True(await db.Set<SbTaskComment>().AsNoTracking().AnyAsync(c => c.ProjectTaskId == newItem.Id && c.Content == "Hello sync"));
            Assert.True(await db.Set<SbProjectActivity>().AsNoTracking().CountAsync(a => a.ProjectId == sbProjectId) >= 3);

            // 3. Work reconciliation must find ZERO drift
            var drifted = await SkillBridgeProjectionHook.ReconcileAllWorkAsync(db, CancellationToken.None);
            Assert.Equal(0, drifted);

            var child = await db.Set<WorkItem>().SingleAsync(i => i.ParentId == newItem.Id);
            child.StateId = inProg.Id;
            await db.SaveChangesAsync();
            var revised = await db.Set<SbProjectTask>().AsNoTracking().SingleAsync(t => t.Id == newItem.Id);
            Assert.NotEqual(projectedTask.Version, revised.Version);
            Assert.False(await db.Set<SbTaskChecklistItem>().AnyAsync(c => c.Id == child.Id && c.IsCompleted));

            db.Add(new SbWorkspaceSettings { Id = Guid.NewGuid(), ProjectId = sbProjectId, MembersCanCreateTasks = false });
            await db.SaveChangesAsync();
            var memberHook = new SkillBridgeProjectionHook(new FixedUser(memberUserId), opts,
                new DummyHttpClientFactory(), NullLogger<SkillBridgeProjectionHook>.Instance);
            await using var memberDb = new TwDbContext(dbOptions, Modules, memberHook);
            var blocked = new WorkItem
            {
                Id = Guid.NewGuid(), ProjectId = twProj.Id, WorkspaceId = twProj.WorkspaceId,
                StateId = inProg.Id, Sequence = 101, Title = "Restricted task", CreatedBy = memberUserId,
            };
            memberDb.Add(blocked);
            var denial = await Assert.ThrowsAsync<ApiException>(() => memberDb.SaveChangesAsync());
            Assert.Equal(403, denial.Status);
            Assert.False(await db.Set<WorkItem>().AnyAsync(i => i.Id == blocked.Id));
            Assert.False(await db.Set<SbProjectTask>().AnyAsync(t => t.Id == blocked.Id));
        }
        finally
        {
            await db.Database.EnsureDeletedAsync();
        }
    }
}
