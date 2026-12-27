using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace TeamWorkspace.Api.Migrations
{
    /// <inheritdoc />
    public partial class MoveToTwSchemaAndSkillBridgeLink : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<Guid>(
                name: "SbCompanyId",
                table: "Workspaces",
                type: "uniqueidentifier",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "SbStatus",
                table: "WorkflowStates",
                type: "nvarchar(512)",
                maxLength: 512,
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "SbProjectId",
                table: "Projects",
                type: "uniqueidentifier",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "SbStatus",
                table: "Milestones",
                type: "nvarchar(512)",
                maxLength: 512,
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_Workspaces_SbCompanyId",
                table: "Workspaces",
                column: "SbCompanyId",
                unique: true,
                filter: "[SbCompanyId] IS NOT NULL");

            migrationBuilder.CreateIndex(
                name: "IX_Projects_SbProjectId",
                table: "Projects",
                column: "SbProjectId",
                unique: true,
                filter: "[SbProjectId] IS NOT NULL");

            migrationBuilder.EnsureSchema(
                name: "tw");

            migrationBuilder.RenameTable(
                name: "WorkTemplates",
                newName: "WorkTemplates",
                newSchema: "tw");

            migrationBuilder.RenameTable(
                name: "Workspaces",
                newName: "Workspaces",
                newSchema: "tw");

            migrationBuilder.RenameTable(
                name: "WorkspaceMembers",
                newName: "WorkspaceMembers",
                newSchema: "tw");

            migrationBuilder.RenameTable(
                name: "Worklogs",
                newName: "Worklogs",
                newSchema: "tw");

            migrationBuilder.RenameTable(
                name: "WorkItems",
                newName: "WorkItems",
                newSchema: "tw");

            migrationBuilder.RenameTable(
                name: "WorkItemModules",
                newName: "WorkItemModules",
                newSchema: "tw");

            migrationBuilder.RenameTable(
                name: "WorkItemLabels",
                newName: "WorkItemLabels",
                newSchema: "tw");

            migrationBuilder.RenameTable(
                name: "WorkItemAssignees",
                newName: "WorkItemAssignees",
                newSchema: "tw");

            migrationBuilder.RenameTable(
                name: "WorkflowStates",
                newName: "WorkflowStates",
                newSchema: "tw");

            migrationBuilder.RenameTable(
                name: "Webhooks",
                newName: "Webhooks",
                newSchema: "tw");

            migrationBuilder.RenameTable(
                name: "WebhookDeliveries",
                newName: "WebhookDeliveries",
                newSchema: "tw");

            migrationBuilder.RenameTable(
                name: "Users",
                newName: "Users",
                newSchema: "tw");

            migrationBuilder.RenameTable(
                name: "UserProfiles",
                newName: "UserProfiles",
                newSchema: "tw");

            migrationBuilder.RenameTable(
                name: "UserPreferences",
                newName: "UserPreferences",
                newSchema: "tw");

            migrationBuilder.RenameTable(
                name: "UserExternalLogins",
                newName: "UserExternalLogins",
                newSchema: "tw");

            migrationBuilder.RenameTable(
                name: "TransitionRules",
                newName: "TransitionRules",
                newSchema: "tw");

            migrationBuilder.RenameTable(
                name: "Teamspaces",
                newName: "Teamspaces",
                newSchema: "tw");

            migrationBuilder.RenameTable(
                name: "TeamspaceProjects",
                newName: "TeamspaceProjects",
                newSchema: "tw");

            migrationBuilder.RenameTable(
                name: "Teams",
                newName: "Teams",
                newSchema: "tw");

            migrationBuilder.RenameTable(
                name: "TeamMembers",
                newName: "TeamMembers",
                newSchema: "tw");

            migrationBuilder.RenameTable(
                name: "Stickies",
                newName: "Stickies",
                newSchema: "tw");

            migrationBuilder.RenameTable(
                name: "Sprints",
                newName: "Sprints",
                newSchema: "tw");

            migrationBuilder.RenameTable(
                name: "SavedViews",
                newName: "SavedViews",
                newSchema: "tw");

            migrationBuilder.RenameTable(
                name: "RepoConnections",
                newName: "RepoConnections",
                newSchema: "tw");

            migrationBuilder.RenameTable(
                name: "Releases",
                newName: "Releases",
                newSchema: "tw");

            migrationBuilder.RenameTable(
                name: "RecurringItems",
                newName: "RecurringItems",
                newSchema: "tw");

            migrationBuilder.RenameTable(
                name: "RecentVisits",
                newName: "RecentVisits",
                newSchema: "tw");

            migrationBuilder.RenameTable(
                name: "Reactions",
                newName: "Reactions",
                newSchema: "tw");

            migrationBuilder.RenameTable(
                name: "QuickLinks",
                newName: "QuickLinks",
                newSchema: "tw");

            migrationBuilder.RenameTable(
                name: "Projects",
                newName: "Projects",
                newSchema: "tw");

            migrationBuilder.RenameTable(
                name: "ProjectMembers",
                newName: "ProjectMembers",
                newSchema: "tw");

            migrationBuilder.RenameTable(
                name: "PageVersions",
                newName: "PageVersions",
                newSchema: "tw");

            migrationBuilder.RenameTable(
                name: "Pages",
                newName: "Pages",
                newSchema: "tw");

            migrationBuilder.RenameTable(
                name: "Notifications",
                newName: "Notifications",
                newSchema: "tw");

            migrationBuilder.RenameTable(
                name: "NotificationPreferences",
                newName: "NotificationPreferences",
                newSchema: "tw");

            migrationBuilder.RenameTable(
                name: "Modules",
                newName: "Modules",
                newSchema: "tw");

            migrationBuilder.RenameTable(
                name: "ModuleLinks",
                newName: "ModuleLinks",
                newSchema: "tw");

            migrationBuilder.RenameTable(
                name: "Milestones",
                newName: "Milestones",
                newSchema: "tw");

            migrationBuilder.RenameTable(
                name: "Labels",
                newName: "Labels",
                newSchema: "tw");

            migrationBuilder.RenameTable(
                name: "ItemSubscribers",
                newName: "ItemSubscribers",
                newSchema: "tw");

            migrationBuilder.RenameTable(
                name: "ItemRelations",
                newName: "ItemRelations",
                newSchema: "tw");

            migrationBuilder.RenameTable(
                name: "ItemLinks",
                newName: "ItemLinks",
                newSchema: "tw");

            migrationBuilder.RenameTable(
                name: "ItemKinds",
                newName: "ItemKinds",
                newSchema: "tw");

            migrationBuilder.RenameTable(
                name: "ItemExternalRefs",
                newName: "ItemExternalRefs",
                newSchema: "tw");

            migrationBuilder.RenameTable(
                name: "ItemAttachments",
                newName: "ItemAttachments",
                newSchema: "tw");

            migrationBuilder.RenameTable(
                name: "ItemApprovals",
                newName: "ItemApprovals",
                newSchema: "tw");

            migrationBuilder.RenameTable(
                name: "ItemActivities",
                newName: "ItemActivities",
                newSchema: "tw");

            migrationBuilder.RenameTable(
                name: "IotProjects",
                newName: "IotProjects",
                newSchema: "tw");

            migrationBuilder.RenameTable(
                name: "Invites",
                newName: "Invites",
                newSchema: "tw");

            migrationBuilder.RenameTable(
                name: "IntakeShares",
                newName: "IntakeShares",
                newSchema: "tw");

            migrationBuilder.RenameTable(
                name: "IntakeItems",
                newName: "IntakeItems",
                newSchema: "tw");

            migrationBuilder.RenameTable(
                name: "Initiatives",
                newName: "Initiatives",
                newSchema: "tw");

            migrationBuilder.RenameTable(
                name: "InitiativeProjects",
                newName: "InitiativeProjects",
                newSchema: "tw");

            migrationBuilder.RenameTable(
                name: "FileAssets",
                newName: "FileAssets",
                newSchema: "tw");

            migrationBuilder.RenameTable(
                name: "Favorites",
                newName: "Favorites",
                newSchema: "tw");

            migrationBuilder.RenameTable(
                name: "FavoriteFolders",
                newName: "FavoriteFolders",
                newSchema: "tw");

            migrationBuilder.RenameTable(
                name: "DescriptionVersions",
                newName: "DescriptionVersions",
                newSchema: "tw");

            migrationBuilder.RenameTable(
                name: "Dashboards",
                newName: "Dashboards",
                newSchema: "tw");

            migrationBuilder.RenameTable(
                name: "CustomFieldValues",
                newName: "CustomFieldValues",
                newSchema: "tw");

            migrationBuilder.RenameTable(
                name: "CustomFieldDefs",
                newName: "CustomFieldDefs",
                newSchema: "tw");

            migrationBuilder.RenameTable(
                name: "Comments",
                newName: "Comments",
                newSchema: "tw");

            migrationBuilder.RenameTable(
                name: "AutomationRules",
                newName: "AutomationRules",
                newSchema: "tw");

            migrationBuilder.RenameTable(
                name: "AuthSessions",
                newName: "AuthSessions",
                newSchema: "tw");

            migrationBuilder.RenameTable(
                name: "ApiTokens",
                newName: "ApiTokens",
                newSchema: "tw");

            migrationBuilder.RenameTable(
                name: "AccountTokens",
                newName: "AccountTokens",
                newSchema: "tw");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_Workspaces_SbCompanyId",
                schema: "tw",
                table: "Workspaces");

            migrationBuilder.DropIndex(
                name: "IX_Projects_SbProjectId",
                schema: "tw",
                table: "Projects");

            migrationBuilder.DropColumn(
                name: "SbCompanyId",
                schema: "tw",
                table: "Workspaces");

            migrationBuilder.DropColumn(
                name: "SbStatus",
                schema: "tw",
                table: "WorkflowStates");

            migrationBuilder.DropColumn(
                name: "SbProjectId",
                schema: "tw",
                table: "Projects");

            migrationBuilder.DropColumn(
                name: "SbStatus",
                schema: "tw",
                table: "Milestones");

            migrationBuilder.RenameTable(
                name: "WorkTemplates",
                schema: "tw",
                newName: "WorkTemplates");

            migrationBuilder.RenameTable(
                name: "Workspaces",
                schema: "tw",
                newName: "Workspaces");

            migrationBuilder.RenameTable(
                name: "WorkspaceMembers",
                schema: "tw",
                newName: "WorkspaceMembers");

            migrationBuilder.RenameTable(
                name: "Worklogs",
                schema: "tw",
                newName: "Worklogs");

            migrationBuilder.RenameTable(
                name: "WorkItems",
                schema: "tw",
                newName: "WorkItems");

            migrationBuilder.RenameTable(
                name: "WorkItemModules",
                schema: "tw",
                newName: "WorkItemModules");

            migrationBuilder.RenameTable(
                name: "WorkItemLabels",
                schema: "tw",
                newName: "WorkItemLabels");

            migrationBuilder.RenameTable(
                name: "WorkItemAssignees",
                schema: "tw",
                newName: "WorkItemAssignees");

            migrationBuilder.RenameTable(
                name: "WorkflowStates",
                schema: "tw",
                newName: "WorkflowStates");

            migrationBuilder.RenameTable(
                name: "Webhooks",
                schema: "tw",
                newName: "Webhooks");

            migrationBuilder.RenameTable(
                name: "WebhookDeliveries",
                schema: "tw",
                newName: "WebhookDeliveries");

            migrationBuilder.RenameTable(
                name: "Users",
                schema: "tw",
                newName: "Users");

            migrationBuilder.RenameTable(
                name: "UserProfiles",
                schema: "tw",
                newName: "UserProfiles");

            migrationBuilder.RenameTable(
                name: "UserPreferences",
                schema: "tw",
                newName: "UserPreferences");

            migrationBuilder.RenameTable(
                name: "UserExternalLogins",
                schema: "tw",
                newName: "UserExternalLogins");

            migrationBuilder.RenameTable(
                name: "TransitionRules",
                schema: "tw",
                newName: "TransitionRules");

            migrationBuilder.RenameTable(
                name: "Teamspaces",
                schema: "tw",
                newName: "Teamspaces");

            migrationBuilder.RenameTable(
                name: "TeamspaceProjects",
                schema: "tw",
                newName: "TeamspaceProjects");

            migrationBuilder.RenameTable(
                name: "Teams",
                schema: "tw",
                newName: "Teams");

            migrationBuilder.RenameTable(
                name: "TeamMembers",
                schema: "tw",
                newName: "TeamMembers");

            migrationBuilder.RenameTable(
                name: "Stickies",
                schema: "tw",
                newName: "Stickies");

            migrationBuilder.RenameTable(
                name: "Sprints",
                schema: "tw",
                newName: "Sprints");

            migrationBuilder.RenameTable(
                name: "SavedViews",
                schema: "tw",
                newName: "SavedViews");

            migrationBuilder.RenameTable(
                name: "RepoConnections",
                schema: "tw",
                newName: "RepoConnections");

            migrationBuilder.RenameTable(
                name: "Releases",
                schema: "tw",
                newName: "Releases");

            migrationBuilder.RenameTable(
                name: "RecurringItems",
                schema: "tw",
                newName: "RecurringItems");

            migrationBuilder.RenameTable(
                name: "RecentVisits",
                schema: "tw",
                newName: "RecentVisits");

            migrationBuilder.RenameTable(
                name: "Reactions",
                schema: "tw",
                newName: "Reactions");

            migrationBuilder.RenameTable(
                name: "QuickLinks",
                schema: "tw",
                newName: "QuickLinks");

            migrationBuilder.RenameTable(
                name: "Projects",
                schema: "tw",
                newName: "Projects");

            migrationBuilder.RenameTable(
                name: "ProjectMembers",
                schema: "tw",
                newName: "ProjectMembers");

            migrationBuilder.RenameTable(
                name: "PageVersions",
                schema: "tw",
                newName: "PageVersions");

            migrationBuilder.RenameTable(
                name: "Pages",
                schema: "tw",
                newName: "Pages");

            migrationBuilder.RenameTable(
                name: "Notifications",
                schema: "tw",
                newName: "Notifications");

            migrationBuilder.RenameTable(
                name: "NotificationPreferences",
                schema: "tw",
                newName: "NotificationPreferences");

            migrationBuilder.RenameTable(
                name: "Modules",
                schema: "tw",
                newName: "Modules");

            migrationBuilder.RenameTable(
                name: "ModuleLinks",
                schema: "tw",
                newName: "ModuleLinks");

            migrationBuilder.RenameTable(
                name: "Milestones",
                schema: "tw",
                newName: "Milestones");

            migrationBuilder.RenameTable(
                name: "Labels",
                schema: "tw",
                newName: "Labels");

            migrationBuilder.RenameTable(
                name: "ItemSubscribers",
                schema: "tw",
                newName: "ItemSubscribers");

            migrationBuilder.RenameTable(
                name: "ItemRelations",
                schema: "tw",
                newName: "ItemRelations");

            migrationBuilder.RenameTable(
                name: "ItemLinks",
                schema: "tw",
                newName: "ItemLinks");

            migrationBuilder.RenameTable(
                name: "ItemKinds",
                schema: "tw",
                newName: "ItemKinds");

            migrationBuilder.RenameTable(
                name: "ItemExternalRefs",
                schema: "tw",
                newName: "ItemExternalRefs");

            migrationBuilder.RenameTable(
                name: "ItemAttachments",
                schema: "tw",
                newName: "ItemAttachments");

            migrationBuilder.RenameTable(
                name: "ItemApprovals",
                schema: "tw",
                newName: "ItemApprovals");

            migrationBuilder.RenameTable(
                name: "ItemActivities",
                schema: "tw",
                newName: "ItemActivities");

            migrationBuilder.RenameTable(
                name: "IotProjects",
                schema: "tw",
                newName: "IotProjects");

            migrationBuilder.RenameTable(
                name: "Invites",
                schema: "tw",
                newName: "Invites");

            migrationBuilder.RenameTable(
                name: "IntakeShares",
                schema: "tw",
                newName: "IntakeShares");

            migrationBuilder.RenameTable(
                name: "IntakeItems",
                schema: "tw",
                newName: "IntakeItems");

            migrationBuilder.RenameTable(
                name: "Initiatives",
                schema: "tw",
                newName: "Initiatives");

            migrationBuilder.RenameTable(
                name: "InitiativeProjects",
                schema: "tw",
                newName: "InitiativeProjects");

            migrationBuilder.RenameTable(
                name: "FileAssets",
                schema: "tw",
                newName: "FileAssets");

            migrationBuilder.RenameTable(
                name: "Favorites",
                schema: "tw",
                newName: "Favorites");

            migrationBuilder.RenameTable(
                name: "FavoriteFolders",
                schema: "tw",
                newName: "FavoriteFolders");

            migrationBuilder.RenameTable(
                name: "DescriptionVersions",
                schema: "tw",
                newName: "DescriptionVersions");

            migrationBuilder.RenameTable(
                name: "Dashboards",
                schema: "tw",
                newName: "Dashboards");

            migrationBuilder.RenameTable(
                name: "CustomFieldValues",
                schema: "tw",
                newName: "CustomFieldValues");

            migrationBuilder.RenameTable(
                name: "CustomFieldDefs",
                schema: "tw",
                newName: "CustomFieldDefs");

            migrationBuilder.RenameTable(
                name: "Comments",
                schema: "tw",
                newName: "Comments");

            migrationBuilder.RenameTable(
                name: "AutomationRules",
                schema: "tw",
                newName: "AutomationRules");

            migrationBuilder.RenameTable(
                name: "AuthSessions",
                schema: "tw",
                newName: "AuthSessions");

            migrationBuilder.RenameTable(
                name: "ApiTokens",
                schema: "tw",
                newName: "ApiTokens");

            migrationBuilder.RenameTable(
                name: "AccountTokens",
                schema: "tw",
                newName: "AccountTokens");
        }
    }
}
