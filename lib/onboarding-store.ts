import { create } from "zustand"
import { persist } from "zustand/middleware"

interface OnboardingState {
  // Step 1: Account Information
  name: string
  email: string
  password: string
  
  // Step 2: Location
  zipCode: string
  
  // Step 3: Favorite Stores
  favoriteStores: string[]
  
  // Step 4: Watch List
  watchList: string[]
  
  // Actions
  setName: (name: string) => void
  setEmail: (email: string) => void
  setPassword: (password: string) => void
  setZipCode: (zipCode: string) => void
  setFavoriteStores: (stores: string[]) => void
  addFavoriteStore: (store: string) => void
  removeFavoriteStore: (store: string) => void
  setWatchList: (items: string[]) => void
  addWatchItem: (item: string) => void
  removeWatchItem: (item: string) => void
  clearOnboarding: () => void
  
  // Validation
  isStep1Valid: () => boolean
  isStep2Valid: () => boolean
  isStep3Valid: () => boolean
  isStep4Valid: () => boolean
}

export const useOnboardingStore = create<OnboardingState>()(
  persist(
    (set, get) => ({
      // Initial state
      name: "",
      email: "",
      password: "",
      zipCode: "",
      favoriteStores: [],
      watchList: [],
      
      // Actions
      setName: (name: string) => set({ name }),
      setEmail: (email: string) => set({ email }),
      setPassword: (password: string) => set({ password }),
      setZipCode: (zipCode: string) => set({ zipCode }),
      setFavoriteStores: (stores: string[]) => set({ favoriteStores: stores }),
      addFavoriteStore: (store: string) => set((state) => ({
        favoriteStores: [...state.favoriteStores, store]
      })),
      removeFavoriteStore: (store: string) => set((state) => ({
        favoriteStores: state.favoriteStores.filter(s => s !== store)
      })),
      setWatchList: (items: string[]) => set({ watchList: items }),
      addWatchItem: (item: string) => set((state) => ({
        watchList: [...state.watchList, item]
      })),
      removeWatchItem: (item: string) => set((state) => ({
        watchList: state.watchList.filter(i => i !== item)
      })),
      clearOnboarding: () => set({
        name: "",
        email: "",
        password: "",
        zipCode: "",
        favoriteStores: [],
        watchList: []
      }),
      
      // Validation
      isStep1Valid: () => {
        const { name, email, password } = get()
        return name.trim() !== "" && 
               email.trim() !== "" && 
               password.length >= 6
      },
      isStep2Valid: () => {
        const { zipCode } = get()
        return zipCode.trim() !== "" && /^\d{5}$/.test(zipCode.trim())
      },
      isStep3Valid: () => {
        const { favoriteStores } = get()
        return favoriteStores.length > 0
      },
      isStep4Valid: () => {
        const { watchList } = get()
        return watchList.length > 0
      }
    }),
    {
      name: "club-coop-onboarding",
      partialize: (state) => ({
        name: state.name,
        email: state.email,
        password: state.password,
        zipCode: state.zipCode,
        favoriteStores: state.favoriteStores,
        watchList: state.watchList
      })
    }
  )
) 