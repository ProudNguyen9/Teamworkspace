import { create } from 'zustand'

export const useProjectCreate = create<{ open: boolean; show: () => void; hide: () => void }>(set => ({
  open: false,
  show: () => set({ open: true }),
  hide: () => set({ open: false }),
}))

export const openProjectCreate = () => useProjectCreate.getState().show()
