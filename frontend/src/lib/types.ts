// Kiểu dữ liệu khớp contract backend /api/v1 (thiết kế riêng của DNTU TeamWorkspace)
export interface AuthTokens { accessToken: string; refreshToken: string; expiresAt?: string; accessTokenExpiresAt?: string; refreshTokenExpiresAt?: string; sessionId?: string; isNewUser?: boolean; requiresVerification?: boolean }
export interface Me {
  id: string; email: string; displayName: string; avatarUrl?: string | null;
  kind: string; studentCode?: string | null; lecturerCode?: string | null;
  theme: string; language: string; timezone: string; isOnboarded: boolean; isSystemAdmin: boolean;
}
export interface WorkspaceSummary {
  id: string; name: string; slug: string; description?: string | null; logoUrl?: string | null;
  role: string; memberCount: number; projectCount: number; createdAt: string;
}
export interface WorkspaceDetail {
  id: string; name: string; slug: string; description: string; logoUrl?: string | null;
  timezone: string; myRole: string; memberCount: number; createdAt: string;
}
export interface MemberInfo { id: string; userId: string; displayName: string; email: string; avatarUrl?: string | null; role: string; joinedAt: string }
export interface InviteInfo {
  id: string; email: string; role: string; projectId?: string | null;
  workspaceName: string; workspaceSlug: string; invitedByName: string; createdAt: string; expiresAt: string; status: string;
  token: string
}
export interface Project {
  id: string; name: string; key: string; description: string; coverUrl?: string | null;
  icon: string; color: string; isPrivate: boolean; leadId?: string | null; leadName?: string | null;
  archivedAt?: string | null; cyclesEnabled: boolean; modulesEnabled: boolean; pagesEnabled: boolean;
  viewsEnabled: boolean; intakeEnabled: boolean; requireApprovalToComplete: boolean; estimateScale: string;
  memberCount: number; itemCount: number; myRole: string; isFavorite: boolean; createdAt: string; kind?: string;
}
export interface State { id: string; name: string; color: string; group: string; position: number; isDefault: boolean }
export interface Label { id: string; name: string; color: string }
export interface Kind { id: string; name: string; icon: string; color: string; isDefault: boolean }
export interface Sprint {
  id: string; name: string; description: string; startDate?: string | null; endDate?: string | null;
  position: number; archived: boolean; totalItems: number; doneItems: number; createdAt: string;
}
export interface Module {
  id: string; name: string; description: string; status: string; startDate?: string | null; targetDate?: string | null;
  leadId?: string | null; leadName?: string | null; archived: boolean; totalItems: number; doneItems: number;
  links: { id: string; title: string; url: string }[]; createdAt: string;
}
export interface ItemUser { id: string; displayName: string; avatarUrl?: string | null }
export interface ItemSummary {
  id: string; sequence: number; key: string; title: string; stateId: string; stateName: string; stateColor: string; stateGroup: string;
  kindId?: string | null; kindName?: string | null; priority: string; parentId?: string | null;
  startDate?: string | null; dueDate?: string | null; estimatePoints?: number | null; sprintId?: string | null;
  teamId?: string | null; teamName?: string | null; teamColor?: string | null;
  sortOrder: number; isDraft: boolean; archived: boolean; assignees: ItemUser[]; labels: Label[];
  subtaskCount: number; commentCount: number; updatedAt: string; createdAt: string;
}
export interface ItemDetail {
  id: string; sequence: number; key: string; title: string; descriptionHtml: string; stateId: string; kindId?: string | null;
  priority: string; parentId?: string | null; parentKey?: string | null; parentTitle?: string | null;
  startDate?: string | null; dueDate?: string | null; estimatePoints?: number | null;
  sprintId?: string | null; sprintName?: string | null; teamId?: string | null; teamName?: string | null; teamColor?: string | null; isDraft: boolean; archived: boolean;
  assignees: ItemUser[]; labels: Label[]; moduleIds: string[]; subscribed: boolean;
  projectId: string; projectKey: string; projectName: string; completedAt?: string | null; updatedAt: string; createdAt: string;
  milestoneId?: string | null; milestoneName?: string | null; releaseId?: string | null; releaseName?: string | null;
  customValues?: CustomFieldValue[] | null; worklogMinutes?: number; pendingApprovals?: number; requireApprovalToComplete?: boolean;
}
export interface PagedResult<T> { items: T[]; total: number; page: number; pageSize: number }
export interface Comment {
  id: string; authorId: string; authorName: string; authorAvatar?: string | null; bodyHtml: string;
  parentId?: string | null; editedAt?: string | null; reactions: { emoji: string; count: number; mine: boolean }[]; createdAt: string;
}
export interface Activity { id: string; action: string; field?: string | null; oldValue?: string | null; newValue?: string | null; actorName: string; createdAt: string }
export interface AppNotification { id: string; kind: string; title: string; body: string; url: string; read: boolean; createdAt: string }
export interface SavedView { id: string; projectId?: string | null; name: string; filtersJson: string; displayJson: string; isShared: boolean; position: number }
export interface PageMeta { id: string; title: string; parentId?: string | null; position: number; updatedAt: string }
export interface PageDetail { id: string; title: string; contentHtml: string; parentId?: string | null; isLocked: boolean; shareId?: string | null; updatedAt: string; collabState?: string | null; collabRevision?: number | null; collabUpdatedAt?: string | null }
export interface IntakeItem {
  id: string; sequence: number; title: string; descriptionText: string; status: string;
  priority: string; createdByEmail?: string | null; acceptedItemId?: string | null; createdAt: string;
}
export interface WorkspaceIntakeItem extends IntakeItem {
  projectId: string; projectName: string; projectKey: string; projectColor: string;
}
export interface HomeData {
  stats: { assigned: number; created: number; completed: number };
  myItems: { id: string; title: string; dueDate?: string | null; priority: string; key: string; projectId: string }[];
}

// ---------- Chức năng nâng cao ----------
export interface TransitionRule { id: string; fromStateId?: string | null; fromStateName?: string | null; toStateId: string; toStateName: string; toStateColor: string; minRole: string }
export interface Approval { id: string; approverId: string; approverName: string; approverAvatar?: string | null; status: string; note?: string | null; requestedById: string; requestedByName: string; decidedAt?: string | null; createdAt: string }
export interface AutomationRule { id: string; name: string; trigger: string; triggerStateId?: string | null; triggerStateName?: string | null; triggerDays?: number | null; action: string; actionTargetId?: string | null; actionValue?: string | null; enabled: boolean; position: number }
export interface RecurringItem { id: string; title: string; payloadJson: string; freq: string; interval: number; until?: string | null; nextRunAt: string; active: boolean; createdAt: string }
export interface CustomFieldDef { id: string; kindId?: string | null; kindName?: string | null; name: string; type: string; optionsJson: string; required: boolean; position: number }
export interface CustomFieldValue { fieldId: string; name: string; type: string; required: boolean; value: unknown }
export interface Worklog { id: string; userId: string; userName: string; userAvatar?: string | null; minutes: number; workDate: string; note: string; createdAt: string }
export interface Milestone { id: string; name: string; description: string; dueDate?: string | null; position: number; totalItems: number; doneItems: number; createdAt: string }
export interface Release { id: string; name: string; version: string; status: string; releaseDate?: string | null; totalItems: number; doneItems: number; createdAt: string }
export interface WorkTemplate { id: string; projectId?: string | null; scope: string; name: string; payloadJson: string; createdAt: string }
export interface RepoConnection { id: string; provider: string; repoUrl: string; hasToken: boolean; lastSyncAt?: string | null; linkedItems: number; createdAt: string }
export interface ExternalRef { id: string; provider: string; externalKey: string; url: string; title: string; kind: string; status?: string | null }
export interface IntakeShare { id: string; token: string; enabled: boolean; requireEmail: boolean; allowPriority: boolean }
export interface PublicIntakeForm { projectName: string; projectColor: string; workspaceName: string; requireEmail: boolean; allowPriority: boolean }
export interface WsItem {
  id: string; sequence: number; key: string; title: string; projectId: string; projectName: string; projectColor: string;
  stateName: string; stateColor: string; stateGroup: string; kindName?: string | null; priority: string;
  startDate?: string | null; dueDate?: string | null; isDraft: boolean; assignees: ItemUser[]; updatedAt: string;
}
export interface Initiative { id: string; name: string; descriptionHtml: string; ownerId?: string | null; ownerName?: string | null; status: string; targetDate?: string | null; totalItems: number; doneItems: number; projectIds: string[]; createdAt: string }
export interface ProjectProgress { projectId: string; name: string; key: string; color: string; icon: string; total: number; done: number }
export interface Teamspace { id: string; name: string; description: string; icon: string; color: string; position: number; projectCount: number; totalItems: number; doneItems: number; createdAt: string }
export interface Dashboard { id: string; name: string; layoutJson: string; ownerId: string; ownerName: string; isShared: boolean; updatedAt: string; createdAt: string }
