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
      theme: "light",
      colorway: "olive",
      notificationsEnabled: true,
      setMonth: (month) => set({ month }),
      setTheme: (theme) => set({ theme }),
      setColorway: (colorway) => set({ colorway }),
      setNotificationsEnabled: (notificationsEnabled) => set({ notificationsEnabled }),
    }),
    {
      name: "expense-tracker-prefs",
      version: 1,
      storage: safePersistStorage(),
      migrate: (persistedState) => ({
        ...(persistedState as Partial<PrefsState>),
        theme: "light",
      }),
    },
  ),
)
