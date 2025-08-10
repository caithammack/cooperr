import { create } from "zustand"

interface UIState {
  isSettingsModalOpen: boolean
  openSettingsModal: () => void
  closeSettingsModal: () => void
}

export const useUIStore = create<UIState>((set) => ({
  isSettingsModalOpen: false,
  openSettingsModal: () => set({ isSettingsModalOpen: true }),
  closeSettingsModal: () => set({ isSettingsModalOpen: false }),
})) 