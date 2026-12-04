import { useEffect, useRef } from "react"
import { dashboardApi } from "@/lib/api"
import { usePrefsStore } from "@/store/prefs"

/**
 * Opens the app on a month that actually has records.
 * Runs once per session: if the stored month has no transactions, it switches to the
 * latest month with data. A month the user picked that does have data is left untouched.
 */
export function useDefaultMonth() {
  const month = usePrefsStore((state) => state.month)
  const setMonth = usePrefsStore((state) => state.setMonth)
  const resolved = useRef(false)

  useEffect(() => {
    if (resolved.current) return
    resolved.current = true

    let cancelled = false
    void dashboardApi
      .activeMonth(month)
      .then((result) => {
        if (cancelled) return
        if (!result.selected_has_data && result.month !== month) {
          setMonth(result.month)
        }
      })
      .catch(() => {
        // Keep the stored month when the lookup fails.
      })

    return () => {
      cancelled = true
    }
  }, [month, setMonth])
}
