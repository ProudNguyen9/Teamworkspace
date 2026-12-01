import { create } from 'zustand'
import { get, lastWorkspace } from '../lib/api'
import type { WorkspaceSummary, Project } from '../lib/types'

interface WsState {
  workspaces: WorkspaceSummary[]
  current: WorkspaceSummary | null
  projects: Project[]
  loaded: boolean
  loadWorkspaces: () => Promise<WorkspaceSummary[]>
  select: (slug: string) => Promise<void>
  reloadProjects: () => Promise<void>
  clear: () => void
}

export const useWorkspace = create<WsState>((set, getState) => ({
  workspaces: [], current: null, projects: [], loaded: false,

  async loadWorkspaces() {
    const list = await get<WorkspaceSummary[]>('/api/v1/workspaces')
    set({ workspaces: list, loaded: true })
    return list
  },

  async select(slug) {
    if (getState().current?.slug === slug) return
    const list = getState().workspaces.length ? getState().workspaces : await getState().loadWorkspaces()
    const ws = list.find(w => w.slug === slug) ?? null
    set({ current: ws, projects: [] })
    if (ws) {
      lastWorkspace.set(slug)
      await getState().reloadProjects()
    }
  },

  async reloadProjects() {
    const ws = getState().current
    if (!ws) return
    const projects = await get<Project[]>(`/api/v1/workspaces/${ws.slug}/projects`)
    set({ projects })
  },

  clear: () => set({ workspaces: [], current: null, projects: [], loaded: false }),
}))
