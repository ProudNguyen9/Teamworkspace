// CASL ability — quyền tập trung theo role workspace/project, thay cho check rời rạc.
import { AbilityBuilder, createMongoAbility, type MongoAbility } from '@casl/ability'
import { useMemo } from 'react'
import { useWorkspace } from '../stores/workspace'

export type Actions = 'manage' | 'create' | 'read' | 'update' | 'delete' | 'invite' | 'archive'
export type Subjects = 'Workspace' | 'Project' | 'Item' | 'Member' | 'Settings' | 'Webhook' | 'all'
export type AppAbility = MongoAbility<[Actions, Subjects]>

export function buildAbility(wsRole?: string, projectRole?: string): AppAbility {
  const { can, cannot, build } = new AbilityBuilder<AppAbility>(createMongoAbility)

  if (wsRole === 'Owner' || wsRole === 'Admin') {
    can('manage', 'all')
  } else if (wsRole === 'Member') {
    can('read', 'all')
    can('create', 'Project')
    can('create', 'Item')
    can('update', 'Item')
    cannot('delete', 'Workspace')
    cannot('manage', 'Settings')
    cannot('invite', 'Member')
    cannot('manage', 'Webhook')
  } else {
    // Guest — chỉ xem
    can('read', 'all')
    cannot('create', 'Item')
    cannot('update', 'Item')
  }

  // project lead có quyền quản trị trong project của mình
  if (projectRole === 'Lead') {
    can('manage', 'Project')
    can('archive', 'Project')
  }
  return build()
}

export function useAbility(projectRole?: string): AppAbility {
  const { current } = useWorkspace()
  return useMemo(() => buildAbility(current?.role, projectRole), [current?.role, projectRole])
}

export const can = (ability: AppAbility, action: Actions, subject: Subjects) => ability.can(action, subject)
