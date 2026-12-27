-- Least-privilege SQL login/user for DNTU.TeamWorkspace when running in Integration:Mode = SkillBridge
-- Replace <StrongPassword> and <SharedDatabase> before running against SQL Server.
-- NEVER grant db_owner or DDL permissions on schema [dbo] to this login.

USE [master];
GO
IF NOT EXISTS (SELECT 1 FROM sys.server_principals WHERE name = N'tw_app')
BEGIN
    CREATE LOGIN [tw_app] WITH PASSWORD = N'<StrongPassword>', CHECK_POLICY = ON;
END
GO

USE [<SharedDatabase>];
GO
IF NOT EXISTS (SELECT 1 FROM sys.database_principals WHERE name = N'tw_app')
BEGIN
    CREATE USER [tw_app] FOR LOGIN [tw_app];
END
GO

IF NOT EXISTS (SELECT 1 FROM sys.schemas WHERE name = N'tw')
BEGIN
    EXEC(N'CREATE SCHEMA [tw] AUTHORIZATION [dbo]');
END
GO

-- Full rights ONLY inside schema [tw]
GRANT CONTROL ON SCHEMA::[tw] TO [tw_app];
GO

-- Read-only access to SkillBridge tables in schema [dbo]
GRANT SELECT ON OBJECT::[dbo].[users] TO [tw_app];
GRANT SELECT ON OBJECT::[dbo].[roles] TO [tw_app];
GRANT SELECT ON OBJECT::[dbo].[user_roles] TO [tw_app];
GRANT SELECT ON OBJECT::[dbo].[student_profiles] TO [tw_app];
GRANT SELECT ON OBJECT::[dbo].[lecturer_profiles] TO [tw_app];
GRANT SELECT ON OBJECT::[dbo].[lecturer_assignments] TO [tw_app];
GRANT SELECT ON OBJECT::[dbo].[companies] TO [tw_app];
GRANT SELECT ON OBJECT::[dbo].[company_members] TO [tw_app];
GRANT SELECT ON OBJECT::[dbo].[projects] TO [tw_app];
GRANT SELECT ON OBJECT::[dbo].[project_members] TO [tw_app];
GRANT SELECT ON OBJECT::[dbo].[project_milestones] TO [tw_app];
GRANT SELECT ON OBJECT::[dbo].[workspace_settings] TO [tw_app];
GO

-- Read/write ONLY on the 6 projected / link tables in schema [dbo]
GRANT SELECT, INSERT, UPDATE, DELETE ON OBJECT::[dbo].[project_tasks] TO [tw_app];
GRANT SELECT, INSERT, UPDATE, DELETE ON OBJECT::[dbo].[project_task_assignees] TO [tw_app];
GRANT SELECT, INSERT, UPDATE, DELETE ON OBJECT::[dbo].[task_comments] TO [tw_app];
GRANT SELECT, INSERT, UPDATE, DELETE ON OBJECT::[dbo].[task_checklist_items] TO [tw_app];
GRANT SELECT, INSERT, UPDATE, DELETE ON OBJECT::[dbo].[project_activities] TO [tw_app];
GRANT SELECT, INSERT, UPDATE, DELETE ON OBJECT::[dbo].[workspace_links] TO [tw_app];
GO

-- Explicitly verify no DDL rights on dbo
DENY ALTER, CREATE TABLE, DROP ON SCHEMA::[dbo] TO [tw_app];
GO
