import { create } from "zustand"
import { persist } from "zustand/middleware"
import { currentMonth } from "@/lib/format"
import { safePersistStorage } from "@/lib/safe-storage"

export type Theme = "light" | "dark"
export type Colorway = "olive" | "ocean" | "plum"

interface PrefsState {
  month: string
  theme: Theme
  colorway: Colorway
  notificationsEnabled: boolean
  setMonth: (month: string) => void
  setTheme: (theme: Theme) => void
  setColorway: (colorway: Colorway) => void
  setNotificationsEnabled: (enabled: boolean) => void
}

export const usePrefsStore = create<PrefsState>()(
  persist(
    (set) => ({
      month: currentMonth(),
      theme: "dark",
      colorway: "olive",
      notificationsEnabled: true,
      setMonth: (month) => set({ month }),
      setTheme: (theme) => set({ theme }),
      setColorway: (colorway) => set({ colorway }),
      setNotificationsEnabled: (notificationsEnabled) => set({ notificationsEnabled }),
    }),
    {
      name: "expense-tracker-prefs",
      version: 3,
      storage: safePersistStorage(),
      migrate: (persistedState) => {
        const preferences = persistedState as Partial<PrefsState>
        return {
          ...preferences,
          month: currentMonth(),
          theme: "dark",
        }
      },
      onRehydrateStorage: () => (state) => {
        if (!state) return
        if (state.theme !== "light" && state.theme !== "dark") {
          state.setTheme("dark")
        }
        if (!["olive", "ocean", "plum"].includes(state.colorway)) {
          state.setColorway("olive")
        }
      },
      partialize: (state) => ({
        theme: state.theme,
        colorway: state.colorway,
        notificationsEnabled: state.notificationsEnabled,
      }),
    },
  ),
)
