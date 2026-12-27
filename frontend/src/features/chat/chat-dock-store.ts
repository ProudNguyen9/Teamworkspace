import { create } from 'zustand'
import { chatApi } from './chat.api'
import type { ConversationDto } from './chat.types'

interface DockWindow {
  conversationId: string
  minimized: boolean
  title: string
}

interface ChatDockState {
  windows: DockWindow[]
  unreadTotal: number
  onlineUsers: Set<string>
  setUnreadTotal: (count: number) => void
  setOnlineSnapshot: (userIds: string[]) => void
  setUserOnline: (userId: string, online: boolean) => void
  openWindow: (conversation: ConversationDto) => void
  openDirect: (targetUserId: string, contextCard?: Record<string, unknown>) => Promise<void>
  openProject: (sbProjectId: string) => Promise<void>
  closeWindow: (conversationId: string) => void
  toggleMinimize: (conversationId: string) => void
}

export const useChatDock = create<ChatDockState>((set, get) => ({
  windows: [],
  unreadTotal: 0,
  onlineUsers: new Set<string>(),

  setUnreadTotal: unreadTotal => set({ unreadTotal }),

  setOnlineSnapshot: userIds => set({ onlineUsers: new Set(userIds) }),

  setUserOnline: (userId, online) => set(state => {
    const next = new Set(state.onlineUsers)
    if (online) next.add(userId)
    else next.delete(userId)
    return { onlineUsers: next }
  }),

  openWindow: conversation => set(state => {
    const existing = state.windows.find(w => w.conversationId === conversation.id)
    const title = conversation.title || conversation.participants?.[0]?.displayName || 'Hội thoại'
    if (existing) {
      return { windows: state.windows.map(w => w.conversationId === conversation.id ? { ...w, minimized: false, title } : w) }
    }
    const trimmed = state.windows.slice(-2)
    return { windows: [...trimmed, { conversationId: conversation.id, minimized: false, title }] }
  }),

  async openDirect(targetUserId, contextCard) {
    const conv = await chatApi.openDirect(targetUserId, contextCard)
    get().openWindow(conv)
  },

  async openProject(sbProjectId) {
    const conv = await chatApi.openProject(sbProjectId)
    get().openWindow(conv)
  },

  closeWindow: conversationId => set(state => ({
    windows: state.windows.filter(w => w.conversationId !== conversationId),
  })),

  toggleMinimize: conversationId => set(state => ({
    windows: state.windows.map(w => w.conversationId === conversationId ? { ...w, minimized: !w.minimized } : w),
  })),
}))
