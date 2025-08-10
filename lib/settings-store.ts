import { create } from "zustand"
import { persist } from "zustand/middleware"
import { supabase } from "./supabaseClient"

interface WatchItem {
  id: string
  name: string
}

interface SettingsState {
  zipCode: string
  name: string
  email: string
  preferred_merchants: string[]
  watchList: WatchItem[]
  useCurrentLocation: boolean
  isLoading: boolean
  setZipCode: (zipCode: string) => void
  setName: (name: string) => void
  setEmail: (email: string) => void
  setUseCurrentLocation: (use: boolean) => void
  togglePreferredMerchant: (storeName: string) => void
  addWatchItem: (name: string) => void
  removeWatchItem: (id: string) => void
  loadSettings: () => Promise<void>
  saveSettings: () => Promise<boolean>
}

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set, get) => ({
      zipCode: "",
      name: "",
      email: "",
      preferred_merchants: [],
      watchList: [],
      useCurrentLocation: false,
      isLoading: false,

      setZipCode: (zipCode) => set({ zipCode }),
      setName: (name) => set({ name }),
      setEmail: (email) => set({ email }),
      setUseCurrentLocation: (useCurrentLocation) => set({ useCurrentLocation }),

      togglePreferredMerchant: (storeName) => {
        const { preferred_merchants } = get()
        const newStores = preferred_merchants.includes(storeName)
          ? preferred_merchants.filter((name) => name !== storeName)
          : [...preferred_merchants, storeName]
        set({ preferred_merchants: newStores })
      },

      addWatchItem: (name) => {
        const { watchList } = get()
        const trimmedName = name.trim()
        if (trimmedName && !watchList.some((w) => w.name.toLowerCase() === trimmedName.toLowerCase())) {
          set({ watchList: [...watchList, { id: Date.now().toString(), name: trimmedName }] })
        }
      },

      removeWatchItem: (id) => {
        const { watchList } = get()
        set({ watchList: watchList.filter((item) => item.id !== id) })
      },

      // Hydrate settings from the secure API using the current auth session
      loadSettings: async () => {
        try {
          set({ isLoading: true })
          const { data: { session } } = await supabase.auth.getSession()
          if (!session?.access_token) {
            set({ isLoading: false })
            return
          }
          const res = await fetch('/api/user/settings', {
            headers: { authorization: `Bearer ${session.access_token}` },
          })
          if (!res.ok) {
            set({ isLoading: false })
            return
          }
          const data = await res.json()
          const s = data?.settings || {}
          set({
            name: s.name || '',
            email: s.email || '',
            zipCode: s.zipCode || '',
            preferred_merchants: Array.isArray(s.favoriteStores) ? s.favoriteStores : [],
            watchList: Array.isArray(s.watchList) ? s.watchList : [],
            isLoading: false,
          })
        } catch (_) {
          set({ isLoading: false })
        }
      },

      // Persist current store settings to the secure API
      saveSettings: async () => {
        try {
          const { data: { session } } = await supabase.auth.getSession()
          if (!session?.access_token) return false
          const state = get()
          const payload = {
            name: state.name,
            email: state.email,
            zipCode: state.zipCode,
            favoriteStores: state.preferred_merchants,
            watchList: state.watchList,
          }
          const res = await fetch('/api/user/settings', {
            method: 'PUT',
            headers: {
              'Content-Type': 'application/json',
              authorization: `Bearer ${session.access_token}`,
            },
            body: JSON.stringify(payload),
          })
          if (!res.ok) return false
          // Refresh local store from server source of truth
          await get().loadSettings()
          return true
        } catch (_) {
          return false
        }
      },
    }),
    {
      name: "club-coop-settings",
      partialize: (state) => ({
        zipCode: state.zipCode,
        name: state.name,
        email: state.email,
        preferred_merchants: state.preferred_merchants,
        watchList: state.watchList,
        useCurrentLocation: state.useCurrentLocation
      })
    }
  ),
)
