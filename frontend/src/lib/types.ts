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
  viewsEnabled: boolean; intakeEnabled: boolean; estimateScale: string;
  memberCount: number; itemCount: number; myRole: string; isFavorite: boolean; createdAt: string;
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
