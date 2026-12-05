import { create } from "zustand"
import { persist } from "zustand/middleware"
import { safePersistStorage } from "@/lib/safe-storage"
import type { User } from "@/lib/types"

interface AuthState {
  token: string | null
  user: User | null
  setSession: (token: string, user: User) => void
  setUser: (user: User) => void
  clear: () => void
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      token: null,
      user: null,
      setSession: (token, user) => set({ token, user }),
      setUser: (user) => set({ user }),
      clear: () => set({ token: null, user: null }),
    }),
    {
      name: "expense-tracker-auth",
      storage: safePersistStorage(),
      partialize: (state) => ({ token: state.token, user: state.user }),
      onRehydrateStorage: () => (state) => {
        if (!state) return
        if (typeof state.token !== "string" || state.token.length === 0) {
          state.clear()
        }
      },
    },
  ),
)
