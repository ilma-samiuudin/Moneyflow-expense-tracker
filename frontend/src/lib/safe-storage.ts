import type { PersistStorage, StorageValue } from "zustand/middleware"

/**
 * Persist storage that cannot take the app down.
 *
 * A stored value can be corrupt (an interrupted write, a hand-edited entry, a
 * different shape after a deploy). Reading it must never throw during hydration:
 * the store simply starts from its defaults instead, and a failed write (private
 * mode, full quota) is ignored rather than crashing the render.
 */
export function safePersistStorage<S>(): PersistStorage<S> {
  return {
    getItem: (name) => {
      try {
        const raw = window.localStorage.getItem(name)
        if (!raw) return null
        const parsed = JSON.parse(raw) as StorageValue<S>
        if (!parsed || typeof parsed !== "object" || !("state" in parsed)) return null
        return parsed
      } catch {
        return null
      }
    },
    setItem: (name, value) => {
      try {
        window.localStorage.setItem(name, JSON.stringify(value))
      } catch {
        // Storage is unavailable or full: keep the in-memory session working.
      }
    },
    removeItem: (name) => {
      try {
        window.localStorage.removeItem(name)
      } catch {
        // Nothing to do; the store is already cleared in memory.
      }
    },
  }
}
