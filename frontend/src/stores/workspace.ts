import { create } from 'zustand'
import { tw } from '../api'
import { lastWorkspace } from '../lib/api'
import type { WorkspaceSummary, Project } from '../lib/types'

interface WsState {
  workspaces: WorkspaceSummary[]
  current: WorkspaceSummary | null
  projects: Project[]
  loaded: boolean
  loadWorkspaces: (force?: boolean) => Promise<WorkspaceSummary[]>
  select: (slug: string) => Promise<void>
  reloadProjects: () => Promise<void>
  clear: () => void
}

// dedupe các call loadWorkspaces chạy đồng thời — tránh đánh API trùng khi nhiều component mount cùng lúc
let inflight: Promise<WorkspaceSummary[]> | null = null

export const useWorkspace = create<WsState>((set, getState) => ({
  workspaces: [], current: null, projects: [], loaded: false,

  async loadWorkspaces(force = false) {
    if (inflight) return inflight
    if (getState().loaded && !force) return getState().workspaces
    inflight = tw.getApiV1Workspaces()
      .then(list => { set({ workspaces: list, loaded: true }); return list })
      .finally(() => { inflight = null })
    return inflight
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
    const projects = await tw.getApiV1WorkspacesSlugProjects(ws.slug)
    set({ projects })
  },

  clear: () => set({ workspaces: [], current: null, projects: [], loaded: false }),
}))
